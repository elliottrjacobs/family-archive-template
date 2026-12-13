import { VIEWER } from "./data"
import type { Point, Rect, Viewport } from "./types"

/** Pure geometry for the viewer: fitting, and the flight from a tile. No DOM. */

/** Largest rect with `aspect` that fits inside `area`, centered. */
export function fitRect(area: Rect, aspect: number): Rect {
  const width = Math.min(area.width, area.height * aspect)
  const height = width / aspect
  return { left: area.left + (area.width - width) / 2, top: area.top + (area.height - height) / 2, width, height }
}

export type FlightStart = { transform: string; clipPath: string }

/**
 * Where the fitted frame must start so it sits exactly on the tile: scaled
 * uniformly until it covers the tile, moved onto the tile's center and clipped
 * to its outline. The tile's corner radius is divided by the scale so it reads
 * as the same radius on screen.
 */
export function flightStart(final: Rect, tile: Rect): FlightStart {
  const scale = Math.max(tile.width / final.width, tile.height / final.height)
  const dx = tile.left + tile.width / 2 - (final.left + final.width / 2)
  const dy = tile.top + tile.height / 2 - (final.top + final.height / 2)
  const insetX = Math.max(0, (final.width - tile.width / scale) / 2)
  const insetY = Math.max(0, (final.height - tile.height / scale) / 2)
  const radius = (VIEWER.tileRadius * (tile.width / 132)) / scale
  return {
    transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${scale.toFixed(5)})`,
    clipPath: `inset(${insetY.toFixed(2)}px ${insetX.toFixed(2)}px ${insetY.toFixed(2)}px ${insetX.toFixed(2)}px round ${radius.toFixed(2)}px)`,
  }
}

export const FLIGHT_END: FlightStart = {
  transform: "translate(0px, 0px) scale(1)",
  clipPath: `inset(0px 0px 0px 0px round ${VIEWER.radius}px)`,
}

/** A tile is a valid return target only if a useful part of it is on screen. */
export function isOnScreen(rect: Rect, viewport: Viewport) {
  const visibleW = Math.min(rect.left + rect.width, viewport.w) - Math.max(rect.left, 0)
  const visibleH = Math.min(rect.top + rect.height, viewport.h) - Math.max(rect.top, 0)
  return visibleW > rect.width * 0.2 && visibleH > rect.height * 0.2
}

/** The direction a relative arrives from: the unit vector between the two tiles (0,0 if unknown). */
export function arrivalFrom(from: Point | null, to: Point | null): Point {
  if (!from || !to) return { x: 0, y: 0 }
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  return length < 1 ? { x: 0, y: 0 } : { x: dx / length, y: dy / length }
}
