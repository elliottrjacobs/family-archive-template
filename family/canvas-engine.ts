import { clampCamera, clampScale, fitCamera, glideStep, initialCamera, minScale, mixCamera, wheelShare, worldTransform, zoomAround } from "./camera"
import { BEZIER, CAMERA, TREE } from "./data"
import { cubicBezier } from "./easing"
import { isOnScreen } from "./geometry"
import type { Camera, Point, Rect, TreeLayout } from "./types"

/**
 * The canvas's imperative core. React renders the tree once, inside one
 * "world" element; this module owns the camera and writes the world's
 * transform every frame: drag with inertia, eased wheel panning, zoom around
 * a point, and glides to a person. Nothing here re-renders React.
 */

export type CanvasEngine = ReturnType<typeof createCanvasEngine>

type Options = { layout: TreeLayout; reduced: () => boolean }
type Tween = { from: Camera; to: Camera; start: number; ms: number }

const glide = cubicBezier(...BEZIER.glide)

export function createCanvasEngine(stage: HTMLElement, world: HTMLElement, { layout, reduced }: Options) {
  const tree = { width: layout.width, height: layout.height, horizontal: layout.opening.edge === "left" }
  let viewport = { w: stage.clientWidth, h: stage.clientHeight }
  let camera: Camera = initialCamera(tree, viewport, layout.opening)
  let velocity: Point | null = null
  const wheel = { x: 0, y: 0 }
  let zoomGoal: { scale: number; anchor: Point } | null = null
  let tween: Tween | null = null
  let held = false
  let lifted: string | null = null
  let written = ""
  let last = performance.now()
  let raf = 0
  const listeners = new Set<() => void>()
  let notifiedScale = camera.scale

  const tileOf = (id: string) => world.querySelector<HTMLElement>(`[data-person="${id}"]`)
  const center = () => ({ x: viewport.w / 2, y: viewport.h / 2 })

  function set(next: Camera) {
    camera = clampCamera({ ...next, scale: clampScale(next.scale, tree, viewport) }, tree)
  }

  function pan(dx: number, dy: number) {
    set({ ...camera, x: camera.x + dx / camera.scale, y: camera.y + dy / camera.scale })
  }

  function glideTo(to: Camera, animate = true) {
    velocity = null
    zoomGoal = null
    wheel.x = wheel.y = 0
    const target = clampCamera({ ...to, scale: clampScale(to.scale, tree, viewport) }, tree)
    if (!animate || reduced()) {
      tween = null
      camera = target
    } else tween = { from: camera, to: target, start: performance.now(), ms: CAMERA.moveMs }
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(CAMERA.maxFrameMs, Math.max(0, now - last))
    last = now
    if (tween) {
      const t = Math.min(1, (now - tween.start) / tween.ms)
      camera = mixCamera(tween.from, tween.to, glide(t))
      if (t >= 1) tween = null
    } else if (!held) {
      if (velocity) {
        const step = glideStep(velocity, dt)
        pan(step.move.x, step.move.y)
        velocity = step.velocity
      }
      if (wheel.x || wheel.y) {
        const share = wheelShare(dt)
        pan(wheel.x * share, wheel.y * share)
        wheel.x = Math.abs(wheel.x) < 0.2 ? 0 : wheel.x * (1 - share)
        wheel.y = Math.abs(wheel.y) < 0.2 ? 0 : wheel.y * (1 - share)
      }
      if (zoomGoal) {
        const share = wheelShare(dt * 1.6)
        const scale = Math.exp(Math.log(camera.scale) + (Math.log(zoomGoal.scale) - Math.log(camera.scale)) * share)
        const done = Math.abs(Math.log(zoomGoal.scale / scale)) < 0.002
        set(zoomAround(camera, done ? zoomGoal.scale : scale, zoomGoal.anchor, viewport))
        if (done) zoomGoal = null
      }
    }
    const next = worldTransform(camera, viewport)
    if (next !== written) {
      written = next
      world.style.transform = next
      world.style.setProperty("--zoom", camera.scale.toFixed(4))
    }
    if (Math.abs(camera.scale - notifiedScale) > 0.001) {
      notifiedScale = camera.scale
      listeners.forEach((listener) => listener())
    }
  }

  const observer = new ResizeObserver(() => {
    viewport = { w: stage.clientWidth, h: stage.clientHeight }
    set(camera)
  })
  observer.observe(stage)
  raf = requestAnimationFrame(frame)

  return {
    pan(dx: number, dy: number) {
      tween = null
      pan(dx, dy)
    },
    hold(next: boolean) {
      held = next
      if (next) {
        velocity = null
        tween = null
        zoomGoal = null
        wheel.x = wheel.y = 0
      }
    },
    fling(next: Point) {
      velocity = reduced() ? null : next
    },
    wheel(dx: number, dy: number) {
      velocity = null
      tween = null
      wheel.x += dx
      wheel.y += dy
    },
    /** Zoom by a factor around a stage point, eased (wheel, buttons) or at once (pinch, slider). */
    zoomBy(factor: number, anchor: Point = center(), eased = true) {
      tween = null
      const base = zoomGoal?.scale ?? camera.scale
      const scale = clampScale(base * factor, tree, viewport)
      if (!eased || reduced()) {
        zoomGoal = null
        set(zoomAround(camera, scale, anchor, viewport))
      } else zoomGoal = { scale, anchor }
    },
    zoomTo(scale: number) {
      tween = null
      zoomGoal = null
      set(zoomAround(camera, scale, center(), viewport))
    },
    fit() {
      glideTo(fitCamera(tree, viewport))
    },
    /** Bring a person to the middle of the screen, at a readable zoom if zoomed far out. */
    centerOn(id: string, animate = true) {
      const node = layout.nodes.get(id)
      if (!node) return
      const scale = Math.max(camera.scale, Math.min(1, CAMERA.phoneScale))
      if (layout.opening.edge === "left") {
        glideTo({ x: node.x, y: node.y, scale }, animate)
        return
      }
      glideTo({ x: node.x + TREE.tile / 2, y: node.y + (TREE.tile * 1.25) / 2, scale }, animate)
    },
    pointOf: (id: string) => layout.nodes.get(id),
    /** Reflow a folded chart without moving the branch under the pointer. */
    snapshot: () => ({ ...camera }),
    restore: (previous: Camera) => glideTo(previous, false),
    /** Finish any glide now, so the tile's on-screen rectangle is final. */
    settle() {
      if (tween) camera = tween.to
      tween = null
      written = ""
      frame(performance.now())
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(frame)
    },
    /** The on-screen rectangle of a person's portrait, or null when it isn't usefully visible. */
    rectOf(id: string): Rect | null {
      const img = tileOf(id)?.querySelector(".ft-img")
      if (!img) return null
      const { left, top, width, height } = img.getBoundingClientRect()
      return isOnScreen({ left, top, width, height }, viewport) ? { left, top, width, height } : null
    },
    /** Hide the portrait that is "in" the viewer, so it never shows twice. */
    lift(id: string | null) {
      if (lifted) tileOf(lifted)?.removeAttribute("data-lifted")
      lifted = id
      if (id) tileOf(id)?.setAttribute("data-lifted", "")
    },
    focus(id: string) {
      tileOf(id)?.focus({ preventScroll: true })
    },
    scale: () => camera.scale,
    minScale: () => minScale(tree, viewport),
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    destroy() {
      cancelAnimationFrame(raf)
      observer.disconnect()
    },
  }
}
