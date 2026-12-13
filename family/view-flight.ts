import { BEZIER, GLOBE, TREE } from "./data"
import { bezierCss } from "./easing"
import type { Rect } from "./types"

/**
 * Switching between the tree and the map: each portrait on screen flies from
 * its tile to its birthplace on the globe (or back), shrinking to a dot, while
 * the two views cross-fade underneath. Plain DOM clones and Web Animations.
 */

export type Flight = { src: string; from: Rect; to: Rect }

const DOT = 30

/** A dot-sized square centered on a point on the globe. */
export const dotAt = (point: { x: number; y: number }): Rect => ({ left: point.x - DOT / 2, top: point.y - DOT / 2, width: DOT, height: DOT })

/** Flies portrait clones between rectangles; resolves when they have landed and gone. */
export function flyPortraits(layer: HTMLElement, flights: Flight[], toMap: boolean): Promise<void> {
  if (!flights.length) return Promise.resolve()
  const easing = bezierCss(BEZIER.glide)
  const animations = flights.map((flight, i) => {
    const img = document.createElement("img")
    img.src = flight.src
    img.alt = ""
    img.className = "fv-clone"
    layer.append(img)
    const radius = (rect: Rect, round: boolean) => (round ? "50%" : `${(rect.width / TREE.tile) * 12}px`)
    const box = (rect: Rect, round: boolean) => ({
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      borderRadius: radius(rect, round),
    })
    const delay = Math.min(i * 12, 180)
    const animation = img.animate(
      toMap
        ? [{ ...box(flight.from, false), opacity: 1 }, { ...box(flight.to, true), opacity: 1, offset: 0.8 }, { ...box(flight.to, true), opacity: 0 }]
        : [{ ...box(flight.from, true), opacity: 0 }, { ...box(flight.from, true), opacity: 1, offset: 0.15 }, { ...box(flight.to, false), opacity: 1 }],
      { duration: GLOBE.switchMs, delay, easing, fill: "both" },
    )
    return animation.finished.catch(() => undefined).then(() => img.remove())
  })
  return Promise.all(animations).then(() => undefined)
}
