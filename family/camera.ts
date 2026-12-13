import { CAMERA, TREE } from "./data"
import type { Camera, Point, Viewport, Opening } from "./types"

/** Pure camera math for the tree canvas: inertia, zoom around a point, fitting and bounds. No DOM. */

/** Blend a new pointer velocity sample (px per 16.67ms frame) into the estimate. */
export function blendVelocity(previous: Point, delta: Point, dtMs: number): Point {
  const frames = Math.max(dtMs, 1) / CAMERA.frameMs
  const keep = 1 - CAMERA.velocityBlend
  return {
    x: previous.x * keep + (delta.x / frames) * CAMERA.velocityBlend,
    y: previous.y * keep + (delta.y / frames) * CAMERA.velocityBlend,
  }
}

/** One inertia step: the distance to move and the decayed velocity (null once at rest). */
export function glideStep(velocity: Point, dtMs: number): { move: Point; velocity: Point | null } {
  const frames = dtMs / CAMERA.frameMs
  const move = { x: velocity.x * frames, y: velocity.y * frames }
  const decay = CAMERA.decay ** frames
  const next = { x: velocity.x * decay, y: velocity.y * decay }
  return { move, velocity: Math.abs(next.x) + Math.abs(next.y) < CAMERA.restSpeed ? null : next }
}

/** Share of the remaining wheel distance to cover this frame. */
export const wheelShare = (dtMs: number) => 1 - Math.exp((-CAMERA.wheelSpring * dtMs) / 1000)

export type Bounds = { width: number; height: number; horizontal?: boolean }

/** The zoom that shows the whole tree, with room for the floating controls. */
export function fitScale(tree: Bounds, viewport: Viewport) {
  const room = { w: viewport.w - 48, h: Math.max(40, viewport.h - (tree.horizontal ? 228 : 160)) }
  return Math.min(CAMERA.maxScale, room.w / tree.width, room.h / tree.height)
}

export const minScale = (tree: Bounds, viewport: Viewport) => Math.min(CAMERA.minScale, fitScale(tree, viewport) * 0.9)

export const clampScale = (scale: number, tree: Bounds, viewport: Viewport) => Math.min(CAMERA.maxScale, Math.max(minScale(tree, viewport), scale))

/** The whole tree, centered (a little below center, under the top controls). */
export function fitCamera(tree: Bounds, viewport: Viewport): Camera {
  const scale = fitScale(tree, viewport)
  return { x: tree.width / 2, y: tree.height / 2 - 24 / scale, scale }
}

/**
 * Where the canvas opens: the whole tree when it is still readable, else (phones)
 * the oldest couple at a readable zoom, near the top, with the tree below them.
 */
export function initialCamera(tree: Bounds, viewport: Viewport, opening: Opening): Camera {
  const fit = fitCamera(tree, viewport)
  if (opening.edge === "left") {
    // Keep two generations in reach on a phone. Deeper charts can pan horizontally.
    const scale = Math.min(1.15, Math.max(fit.scale, Math.min(0.72, (viewport.w - 32) / 493)))
    if (scale <= fit.scale) return { ...fit, scale }
    return { x: opening.x + (viewport.w / 2 - 18) / scale, y: opening.y - 20 / scale, scale }
  }
  if (fit.scale >= CAMERA.readableScale) return fit
  const scale = CAMERA.phoneScale
  // The opening point sits 96px below the top of the screen, or 140px above the bottom (clear of the pills).
  const y = opening.edge === "top" ? opening.y + (viewport.h / 2 - 96) / scale : opening.y - (viewport.h / 2 - 140) / scale
  return { x: opening.x, y, scale }
}

/** Keep the screen center over the tree (plus a margin), so it can't be lost off screen. */
export function clampCamera(camera: Camera, tree: Bounds): Camera {
  const m = TREE.margin
  return {
    x: Math.min(tree.width + m, Math.max(-m, camera.x)),
    y: Math.min(tree.height + m, Math.max(-m, camera.y)),
    scale: camera.scale,
  }
}

/** A screen point (relative to the stage) in tree coordinates. */
export function toTree(point: Point, camera: Camera, viewport: Viewport): Point {
  return { x: camera.x + (point.x - viewport.w / 2) / camera.scale, y: camera.y + (point.y - viewport.h / 2) / camera.scale }
}

/** Change the zoom while the tree point under `anchor` (a stage point) stays under it. */
export function zoomAround(camera: Camera, scale: number, anchor: Point, viewport: Viewport): Camera {
  const fixed = toTree(anchor, camera, viewport)
  return { x: fixed.x - (anchor.x - viewport.w / 2) / scale, y: fixed.y - (anchor.y - viewport.h / 2) / scale, scale }
}

/** Interpolate two cameras. Zoom moves in log space, so zooming in and out feel the same speed. */
export function mixCamera(from: Camera, to: Camera, t: number): Camera {
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    scale: Math.exp(Math.log(from.scale) + (Math.log(to.scale) - Math.log(from.scale)) * t),
  }
}

/** The world element's CSS transform for a camera. */
export function worldTransform(camera: Camera, viewport: Viewport) {
  const x = viewport.w / 2 - camera.x * camera.scale
  const y = viewport.h / 2 - camera.y * camera.scale
  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${camera.scale.toFixed(4)})`
}

/** The zoom slider works on a log scale between the smallest and largest zoom. */
export const sliderFraction = (scale: number, min: number, max = CAMERA.maxScale) => Math.log(scale / min) / Math.log(max / min)
export const sliderScale = (fraction: number, min: number, max = CAMERA.maxScale) => min * (max / min) ** Math.min(1, Math.max(0, fraction))
