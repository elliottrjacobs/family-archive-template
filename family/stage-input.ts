import { blendVelocity } from "./camera"
import type { CanvasEngine } from "./canvas-engine"
import { CAMERA } from "./data"
import type { Point } from "./types"

/** What input drives: the tree's camera or the globe's. */
export type Steerable = Pick<CanvasEngine, "pan" | "hold" | "fling" | "wheel" | "zoomBy">

/**
 * Pointer, pinch and wheel input for the canvas. A press becomes a drag after
 * 6px; until then it is still a click on whatever portrait is under it.
 * Releasing a drag hands the blended velocity to the engine as inertia. Two
 * fingers pinch-zoom around their midpoint; Ctrl + wheel (and trackpad pinch)
 * zooms around the pointer; the plain wheel pans.
 */
export function bindStageInput(stage: HTMLElement, engine: Steerable, onBackgroundTap: () => void) {
  const pointers = new Map<number, Point>()
  let press: { x: number; y: number; time: number; travel: number } | null = null
  let dragging = false
  let pinched = false
  let swallowClick = false
  let velocity: Point = { x: 0, y: 0 }
  let pinch: { distance: number; mid: Point } | null = null

  const local = (event: PointerEvent | WheelEvent): Point => {
    const rect = stage.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const pinchState = () => {
    const [a, b] = [...pointers.values()]
    return { distance: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
  }

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return
    pointers.set(event.pointerId, local(event))
    engine.hold(true)
    if (pointers.size === 2) {
      pinch = pinchState()
      pinched = true
      return
    }
    press = { x: event.clientX, y: event.clientY, time: event.timeStamp, travel: 0 }
    dragging = false
    pinched = false
    swallowClick = false
    velocity = { x: 0, y: 0 }
  }

  const onMove = (event: PointerEvent) => {
    if (!pointers.has(event.pointerId)) return
    pointers.set(event.pointerId, local(event))
    if (pinch && pointers.size >= 2) {
      const next = pinchState()
      engine.zoomBy(next.distance / Math.max(1, pinch.distance), next.mid, false)
      engine.pan(pinch.mid.x - next.mid.x, pinch.mid.y - next.mid.y)
      pinch = next
      return
    }
    if (!press) return
    const dx = event.clientX - press.x
    const dy = event.clientY - press.y
    press.travel += Math.hypot(dx, dy)
    if (!dragging && press.travel > CAMERA.dragThreshold) {
      dragging = true
      stage.setPointerCapture(event.pointerId)
      stage.dataset.dragging = "true"
    }
    if (dragging) {
      // The camera moves against the pointer.
      engine.pan(-dx, -dy)
      velocity = blendVelocity(velocity, { x: -dx, y: -dy }, event.timeStamp - press.time)
    }
    press.x = event.clientX
    press.y = event.clientY
    press.time = event.timeStamp
  }

  const onUp = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return
    if (pinch) {
      // One finger left after a pinch: neither a drag nor a tap.
      pinch = null
      press = null
      swallowClick = true
      if (!pointers.size) engine.hold(false)
      return
    }
    if (pointers.size) return
    const wasPress = press
    press = null
    engine.hold(false)
    if (!wasPress) return
    if (!dragging) {
      if (!pinched && (event.target as HTMLElement).closest("[data-person]") === null && event.type === "pointerup") onBackgroundTap()
      return
    }
    dragging = false
    swallowClick = true
    delete stage.dataset.dragging
    if (event.timeStamp - wasPress.time <= 90 && event.type === "pointerup") engine.fling(velocity)
  }

  // A drag or pinch that ends over a portrait must not open it.
  const onClick = (event: MouseEvent) => {
    if (!swallowClick) return
    swallowClick = false
    event.preventDefault()
    event.stopPropagation()
  }

  const onWheel = (event: WheelEvent) => {
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : 1
    if (event.ctrlKey || event.metaKey) engine.zoomBy(Math.exp(-event.deltaY * unit * CAMERA.wheelZoom), local(event))
    else engine.wheel(event.deltaX * unit, event.deltaY * unit)
  }

  stage.addEventListener("pointerdown", onDown)
  stage.addEventListener("pointermove", onMove)
  stage.addEventListener("pointerup", onUp)
  stage.addEventListener("pointercancel", onUp)
  stage.addEventListener("click", onClick, true)
  stage.addEventListener("wheel", onWheel, { passive: false })
  return () => {
    stage.removeEventListener("pointerdown", onDown)
    stage.removeEventListener("pointermove", onMove)
    stage.removeEventListener("pointerup", onUp)
    stage.removeEventListener("pointercancel", onUp)
    stage.removeEventListener("click", onClick, true)
    stage.removeEventListener("wheel", onWheel)
  }
}
