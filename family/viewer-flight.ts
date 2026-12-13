import { BEZIER, VIEWER } from "./data"
import { bezierCss } from "./easing"
import { FLIGHT_END, flightStart } from "./geometry"
import type { Point, Rect } from "./types"

/**
 * The viewer's portrait choreography, on the Web Animations API (after Lou
 * Motion). The frame flies from the tile and unclips; the image inside it
 * settles on its own, much longer, curve.
 */

export type FlightElements = { frame: HTMLElement; img: HTMLElement }

const glide = bezierCss(BEZIER.glide)
const close = bezierCss(BEZIER.close)
const inner = bezierCss(BEZIER.inner)

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
const ms = (duration: number) => (reduced() ? 1 : duration)

function settle(img: HTMLElement, from: number, duration: number) {
  img.animate([{ transform: `scale(${from})` }, { transform: "scale(1)" }], { duration: ms(duration), easing: inner, fill: "both" })
}

/** Open from the tile's rectangle, or rise in when there is no usable tile (a shared link). */
export function playOpen({ frame, img }: FlightElements, final: Rect, source: Rect | null) {
  if (source) {
    frame.animate([flightStart(final, source), FLIGHT_END], { duration: ms(VIEWER.openMs), easing: glide, fill: "both" })
  } else {
    frame.animate(
      [
        { opacity: 0, transform: `translateY(${VIEWER.fallbackRise}px)` },
        { opacity: 1, transform: "translateY(0px)" },
      ],
      { duration: ms(VIEWER.fallbackOpenMs), easing: glide, fill: "both" },
    )
  }
  settle(img, VIEWER.innerFrom, VIEWER.innerMs)
}

/** Jumping to a relative: the new portrait arrives from the side that relative sits on in the tree. */
export function playSwitch({ frame, img }: FlightElements, toward: Point) {
  const x = (toward.x * VIEWER.switchOffset).toFixed(2)
  const y = (toward.y * VIEWER.switchOffset).toFixed(2)
  frame.animate(
    [
      { opacity: 0, transform: `translate(${x}px, ${y}px)` },
      { opacity: 1, transform: "translate(0px, 0px)" },
    ],
    { duration: ms(VIEWER.switchMs), easing: glide, fill: "both" },
  )
  settle(img, VIEWER.switchInnerFrom, VIEWER.switchInnerMs)
}

export function playGhost(ghost: HTMLElement) {
  return ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms(VIEWER.switchFadeMs), easing: "ease-out", fill: "both" }).finished
}

/**
 * Close from wherever the portrait is right now: the computed transform and
 * clip are read first, so closing mid-open continues without a jump. With no
 * tile to return to, the portrait just fades.
 */
export function playClose({ frame, img }: FlightElements, final: Rect, source: Rect | null) {
  const frameStyle = getComputedStyle(frame)
  const current = {
    transform: frameStyle.transform === "none" ? FLIGHT_END.transform : frameStyle.transform,
    clipPath: frameStyle.clipPath === "none" ? FLIGHT_END.clipPath : frameStyle.clipPath,
    opacity: frameStyle.opacity,
  }
  const innerTransform = getComputedStyle(img).transform
  frame.getAnimations().forEach((animation) => animation.cancel())
  img.getAnimations().forEach((animation) => animation.cancel())
  img.animate([{ transform: innerTransform === "none" ? "scale(1)" : innerTransform }, { transform: "scale(1)" }], {
    duration: ms(VIEWER.closeMs),
    easing: close,
    fill: "both",
  })
  const flight = source
    ? frame.animate([current, { ...flightStart(final, source), opacity: 1 }], { duration: ms(VIEWER.closeMs), easing: close, fill: "both" })
    : frame.animate([current, { ...current, opacity: 0 }], { duration: ms(VIEWER.fallbackCloseMs), easing: "ease-out", fill: "both" })
  return flight.finished
}
