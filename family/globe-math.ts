import { GLOBE } from "./data"
import type { Viewport } from "./types"

/**
 * The globe's camera and the projection COBE draws with, so HTML pins and
 * cards can sit exactly on its places. Same formulas as cobe@2's own anchor
 * positions (`U` and `O` in its source). Pure: no React, no DOM.
 */

/** phi spins the globe around its axis, theta tilts it; scale 1 = a globe 0.8 × half the height across. */
export type GlobeCamera = { phi: number; theta: number; scale: number }
export type Projected = { x: number; y: number; visible: boolean }

const RADIUS = 0.8
const rad = (deg: number) => (deg * Math.PI) / 180

/** A [lat, lon] as a point on (or `lift` above) the globe's surface, in COBE's axes. */
export function toVector([lat, lon]: [number, number], lift = 0): [number, number, number] {
  const r = rad(lat)
  const a = rad(lon) - Math.PI
  const o = Math.cos(r)
  const k = RADIUS + lift
  return [-o * Math.cos(a) * k, Math.sin(r) * k, o * Math.sin(a) * k]
}

/** Where a point lands on screen, in pixels; hidden when it's round the back of the globe. */
export function project(point: [number, number], camera: GlobeCamera, viewport: Viewport, lift: number = GLOBE.lift): Projected {
  const [x, y, z] = toVector(point, lift)
  const { phi, theta, scale } = camera
  const c = Math.cos(phi) * x + Math.sin(phi) * z
  const s = Math.sin(phi) * Math.sin(theta) * x + Math.cos(theta) * y - Math.cos(phi) * Math.sin(theta) * z
  const depth = -Math.sin(phi) * Math.cos(theta) * x + Math.sin(theta) * y + Math.cos(phi) * Math.cos(theta) * z
  return {
    x: (((c / (viewport.w / viewport.h)) * scale + 1) / 2) * viewport.w,
    y: ((-s * scale + 1) / 2) * viewport.h,
    visible: depth >= 0 || c * c + s * s >= RADIUS * RADIUS,
  }
}

/** The globe's radius on screen, in pixels. */
export const radiusPx = (scale: number, viewport: Viewport) => (RADIUS * scale * viewport.h) / 2

/** The scale at which the globe's radius is `px` pixels. */
export const scaleFor = (px: number, viewport: Viewport) => (2 * px) / (RADIUS * viewport.h)

/** The camera angles that put a place in the middle of the screen. */
export function facing([lat, lon]: [number, number]) {
  return { phi: wrap((3 * Math.PI) / 2 - rad(lon)), theta: rad(lat) }
}

/** An angle in [-π, π). */
export const wrap = (angle: number) => ((((angle + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI

export function clampGlobe(camera: GlobeCamera, viewport: Viewport): GlobeCamera {
  return {
    phi: camera.phi,
    theta: Math.max(-GLOBE.maxTilt, Math.min(GLOBE.maxTilt, camera.theta)),
    scale: Math.max(minGlobeScale(viewport), Math.min(maxGlobeScale(viewport), camera.scale)),
  }
}

export const minGlobeScale = (viewport: Viewport) => scaleFor(GLOBE.minRadius * Math.min(viewport.w, viewport.h), viewport)
export const maxGlobeScale = (viewport: Viewport) => scaleFor(GLOBE.maxRadius * Math.min(viewport.w, viewport.h), viewport)

/** Between two cameras: the short way round for phi, and zoom in log space. */
export function mixGlobe(from: GlobeCamera, to: GlobeCamera, t: number): GlobeCamera {
  return {
    phi: from.phi + wrap(to.phi - from.phi) * t,
    theta: from.theta + (to.theta - from.theta) * t,
    scale: Math.exp(Math.log(from.scale) + (Math.log(to.scale) - Math.log(from.scale)) * t),
  }
}

/**
 * The camera that frames a set of places: centered on their middle, zoomed so
 * their spread (in degrees from the middle) fills about a third of the screen.
 */
export function frame(center: [number, number], spreadDeg: number, viewport: Viewport): GlobeCamera {
  const room = GLOBE.frameShare * Math.min(viewport.w, viewport.h)
  // Automatic focus keeps enough of the globe visible for geographic context.
  // Manual zoom can still go closer.
  const px = Math.min(0.62 * Math.min(viewport.w, viewport.h), room / Math.max(Math.sin(rad(Math.max(spreadDeg, GLOBE.minSpread))), 0.001))
  return clampGlobe({ ...facing(center), scale: scaleFor(px, viewport) }, viewport)
}

/** The opening view: the North Atlantic, between the old countries and the new. */
export const homeCamera = (viewport: Viewport): GlobeCamera =>
  clampGlobe({ ...facing(GLOBE.home), scale: scaleFor(GLOBE.homeRadius * Math.min(viewport.w, viewport.h), viewport) }, viewport)
