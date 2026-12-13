import createGlobe, { type Arc, type Marker } from "cobe"

import { glideStep, wheelShare } from "./camera"
import { BEZIER, CAMERA, GLOBE } from "./data"
import { cubicBezier } from "./easing"
import { isOnScreen } from "./geometry"
import { clampGlobe, facing, frame, homeCamera, mixGlobe, project, radiusPx, type GlobeCamera } from "./globe-math"
import { layoutOverlay, readOverlay, type Placed } from "./globe-overlay"
import { centroid, spread } from "./journeys"
import type { Point, Rect, Viewport } from "./types"

/**
 * The map's imperative core: a COBE dotted globe in a canvas, and the HTML
 * pins and cards laid over it. React renders the overlay once; every frame
 * this module turns the globe (drag with inertia, eased wheel, glides) and
 * has globe-overlay.ts move each overlay element onto its place.
 */

export type GlobeEngine = ReturnType<typeof createGlobeEngine>
export type GlobeColors = { dark: boolean; base: [number, number, number]; glow: [number, number, number]; marker: [number, number, number]; arc: [number, number, number] }
type Options = { reduced: () => boolean; colors: GlobeColors }

const glide = cubicBezier(...BEZIER.glide)

export function createGlobeEngine(host: HTMLElement, overlay: HTMLElement, { reduced, colors }: Options) {
  const canvas = document.createElement("canvas")
  canvas.className = "fg-canvas"
  // COBE wraps its canvas. Own that wrapper so a Strict Mode remount cannot leave
  // an empty full-height element above the next globe, or remove React's host.
  const mount = document.createElement("div")
  mount.style.cssText = "position:absolute;inset:0"
  mount.append(canvas)
  host.append(mount)
  let viewport: Viewport = { w: host.clientWidth, h: host.clientHeight }
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  let camera: GlobeCamera = homeCamera(viewport)
  let velocity: Point | null = null
  const wheel = { x: 0, y: 0 }
  let zoomGoal: number | null = null
  let tween: { from: GlobeCamera; to: GlobeCamera; start: number; ms: number; done?: () => void } | null = null
  let held = false
  let dirty = true
  let placed: Placed[] = []
  let lifted: string | null = null
  let last = performance.now()
  let raf = 0
  let palette = colors
  let emphasis = false
  let arcs: Arc[] = []
  let arcScale = camera.scale
  let members = new Map<HTMLElement, HTMLElement[]>()
  /** Arcs are drawn in globe units, so they thicken as it zooms: thin them back to the same width on screen. */
  const arcWidth = () => ((emphasis ? 0.9 : 0.3) * homeCamera(viewport).scale) / camera.scale

  const globe = createGlobe(canvas, {
    devicePixelRatio: dpr,
    width: viewport.w,
    height: viewport.h,
    ...camera,
    dark: colors.dark ? 1 : 0,
    diffuse: 1.2,
    mapSamples: GLOBE.mapSamples,
    mapBrightness: colors.dark ? 5 : 8,
    baseColor: colors.base,
    markerColor: colors.marker,
    glowColor: colors.glow,
    arcColor: colors.arc,
    arcWidth: 0.3,
    arcHeight: 0.1,
    markerElevation: GLOBE.lift,
    markers: [],
    arcs: [],
  })

  const set = (next: GlobeCamera) => {
    camera = clampGlobe(next, viewport)
    dirty = true
  }
  const rotate = (dx: number, dy: number) => {
    const r = radiusPx(camera.scale, viewport)
    set({ ...camera, phi: camera.phi - dx / r, theta: camera.theta - dy / r })
  }
  function flyTo(to: GlobeCamera, animate = true) {
    velocity = null
    zoomGoal = null
    wheel.x = wheel.y = 0
    const target = clampGlobe(to, viewport)
    if (!animate || reduced()) {
      tween = null
      set(target)
    } else tween = { from: camera, to: target, start: performance.now(), ms: GLOBE.moveMs }
  }

  function refresh() {
    placed = readOverlay(overlay)
    dirty = true
  }

  function frameLoop(now: number) {
    raf = requestAnimationFrame(frameLoop)
    const dt = Math.min(CAMERA.maxFrameMs, Math.max(0, now - last))
    last = now
    if (tween) {
      const t = Math.min(1, (now - tween.start) / tween.ms)
      camera = mixGlobe(tween.from, tween.to, glide(t))
      dirty = true
      if (t >= 1) {
        const done = tween.done
        tween = null
        done?.()
      }
    } else if (!held) {
      if (velocity) {
        const step = glideStep(velocity, dt)
        rotate(step.move.x, step.move.y)
        velocity = step.velocity
      }
      if (wheel.x || wheel.y) {
        const share = wheelShare(dt)
        rotate(wheel.x * share, wheel.y * share)
        wheel.x = Math.abs(wheel.x) < 0.2 ? 0 : wheel.x * (1 - share)
        wheel.y = Math.abs(wheel.y) < 0.2 ? 0 : wheel.y * (1 - share)
      }
      if (zoomGoal !== null) {
        const share = wheelShare(dt * 1.6)
        const scale = Math.exp(Math.log(camera.scale) + (Math.log(zoomGoal) - Math.log(camera.scale)) * share)
        const done = Math.abs(Math.log(zoomGoal / scale)) < 0.002
        set({ ...camera, scale: done ? zoomGoal : scale })
        if (done) zoomGoal = null
      }
    }
    if (dirty) {
      dirty = false
      const rescale = Math.abs(Math.log(camera.scale / arcScale)) > 0.04
      if (rescale) arcScale = camera.scale
      globe.update({ phi: camera.phi, theta: camera.theta, scale: camera.scale, ...(rescale && arcs.length ? { arcs, arcWidth: arcWidth() } : {}) })
      members = layoutOverlay(placed, camera, viewport)
    }
  }

  const observer = new ResizeObserver(() => {
    viewport = { w: host.clientWidth, h: host.clientHeight }
    globe.update({ width: viewport.w, height: viewport.h })
    set(camera)
  })
  observer.observe(host)
  raf = requestAnimationFrame(frameLoop)

  const portraitOf = (id: string) =>
    [...overlay.querySelectorAll<HTMLElement>(`[data-portrait="${id}"]`)].find((el) => !el.closest("[data-merged], [data-away]")) ?? null

  return {
    pan(dx: number, dy: number) {
      tween = null
      rotate(dx, dy)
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
    zoomBy(factor: number, _anchor?: Point, eased = true) {
      tween = null
      const goal = clampGlobe({ ...camera, scale: (zoomGoal ?? camera.scale) * factor }, viewport).scale
      if (!eased || reduced()) {
        zoomGoal = null
        set({ ...camera, scale: goal })
      } else zoomGoal = goal
    },
    refresh,
    /** Draws places and the legs between them; `strong` for one person's journey, faint for everyone's. */
    draw(markers: Marker[], next: Arc[], strong: boolean) {
      emphasis = strong
      arcs = next
      arcScale = camera.scale
      globe.update({ markers, arcs, arcColor: strong ? palette.marker : palette.arc, arcWidth: arcWidth() })
      dirty = true
    },
    recolor(next: GlobeColors) {
      palette = next
      globe.update({
        dark: next.dark ? 1 : 0,
        baseColor: next.base,
        glowColor: next.glow,
        markerColor: next.marker,
        arcColor: emphasis ? next.marker : next.arc,
        mapBrightness: next.dark ? 5 : 8,
      })
      dirty = true
    },
    home(animate = true) {
      flyTo(homeCamera(viewport), animate)
    },
    /** Turns and zooms to frame a set of places. */
    frame(points: [number, number][], animate = true) {
      if (!points.length) return
      const middle = centroid(points)
      flyTo(frame(middle, spread(points, middle), viewport), animate)
    },
    /** Zooms in on a point (tapping a cluster); false when already as close as it goes. */
    zoomInOn(point: [number, number]) {
      const closer = clampGlobe({ ...facing(point), scale: camera.scale * 2.6 }, viewport)
      if (closer.scale <= camera.scale * 1.05) return false
      flyTo(closer)
      return true
    },
    /** The pins merged into this one (itself first), by their data-place. */
    membersOf(el: HTMLElement) {
      return (members.get(el) ?? [el]).map((member) => member.dataset.place ?? "")
    },
    settle() {
      if (tween) {
        camera = tween.to
        tween = null
      }
      dirty = true
      frameLoop(performance.now())
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(frameLoop)
    },
    /** A visible portrait of this person on the globe (their card or pin face), as a screen rectangle. */
    rectOf(id: string): Rect | null {
      const el = portraitOf(id)
      if (!el) return null
      const { left, top, width, height } = el.getBoundingClientRect()
      return isOnScreen({ left, top, width, height }, viewport) ? { left, top, width, height } : null
    },
    /** Where a place is on screen now, or null round the back. */
    pointAt(at: [number, number]) {
      const p = project(at, camera, viewport)
      return p.visible ? { x: p.x, y: p.y } : null
    },
    lift(id: string | null) {
      if (lifted) overlay.querySelectorAll(`[data-portrait="${lifted}"]`).forEach((el) => el.removeAttribute("data-lifted"))
      lifted = id
      if (id) portraitOf(id)?.setAttribute("data-lifted", "")
    },
    focus(id: string) {
      portraitOf(id)?.closest<HTMLElement>("button")?.focus({ preventScroll: true })
    },
    scale: () => camera.scale,
    destroy() {
      cancelAnimationFrame(raf)
      observer.disconnect()
      globe.destroy()
      mount.remove()
    },
  }
}
