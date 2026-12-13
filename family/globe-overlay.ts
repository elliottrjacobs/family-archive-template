import { GLOBE } from "./data"
import { project, type GlobeCamera } from "./globe-math"
import type { Viewport } from "./types"

/**
 * The HTML laid over the globe: every element with data-lat/data-lon is moved
 * onto its place each time the camera changes. Pins closer than GLOBE.clusterPx
 * merge into the heavier one (which shows the total), and journey cards whose
 * places are close fan out sideways so none hides another.
 */

export type Placed = { el: HTMLElement; at: [number, number]; pin: boolean; weight: number }

/** Reads the overlay's elements. */
export function readOverlay(overlay: HTMLElement): Placed[] {
  return [...overlay.querySelectorAll<HTMLElement>("[data-lat]")].map((el) => ({
    el,
    at: [Number(el.dataset.lat), Number(el.dataset.lon)],
    pin: el.hasAttribute("data-pin"),
    weight: Number(el.dataset.weight ?? 1),
  }))
}

/** Places every element and returns, for each leading pin, the pins merged into it (itself first). */
export function layoutOverlay(placed: Placed[], camera: GlobeCamera, viewport: Viewport) {
  const members = new Map<HTMLElement, HTMLElement[]>()
  const leaders: { x: number; y: number; item: Placed; count: number }[] = []
  const positions = new Map<HTMLElement, ReturnType<typeof project>>()
  for (const item of placed) positions.set(item.el, project(item.at, camera, viewport))

  for (const item of placed.filter((p) => p.pin).sort((a, b) => b.weight - a.weight)) {
    const at = positions.get(item.el)!
    const near = at.visible ? leaders.find((leader) => Math.hypot(leader.x - at.x, leader.y - at.y) < GLOBE.clusterPx) : undefined
    if (near) {
      near.count += item.weight
      members.get(near.item.el)?.push(item.el)
      item.el.dataset.merged = ""
    } else {
      delete item.el.dataset.merged
      if (at.visible) leaders.push({ x: at.x, y: at.y, item, count: item.weight })
      members.set(item.el, [item.el])
    }
  }
  for (const leader of leaders) {
    const grouped = members.get(leader.item.el) ?? []
    const distinctPeople = new Set(grouped.flatMap((el) => (el.dataset.people ?? "").split(",").filter(Boolean)))
    const count = distinctPeople.size || leader.count
    const badge = leader.item.el.querySelector<HTMLElement>("[data-count]")
    if (badge) badge.textContent = count > 1 ? String(count) : ""
    leader.item.el.toggleAttribute("data-cluster", grouped.length > 1)
    leader.item.el.setAttribute("aria-label", grouped.length > 1
      ? `${grouped.length} nearby places, ${count} people. Zoom in to explore.`
      : `${leader.item.el.dataset.label}: ${count} ${count === 1 ? "person" : "people"}`)
  }

  const cards: { x: number; y: number }[] = []
  for (const item of placed) {
    if (item.pin) continue
    const at = positions.get(item.el)!
    const crowd = cards.filter((card) => Math.hypot(card.x - at.x, card.y - at.y) < GLOBE.cardPx).length
    item.el.style.setProperty("--fan", `${crowd ? (crowd % 2 ? 1 : -1) * Math.ceil(crowd / 2) * GLOBE.cardPx * 0.62 : 0}px`)
    if (at.visible) cards.push(at)
  }

  for (const item of placed) {
    const at = positions.get(item.el)!
    item.el.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`
    item.el.toggleAttribute("data-away", !at.visible)
    const hidden = !at.visible || item.el.hasAttribute("data-merged") || at.x < -60 || at.x > viewport.w + 60 || at.y < -60 || at.y > viewport.h + 180
    item.el.inert = hidden
    item.el.setAttribute("aria-hidden", String(hidden))
    item.el.dataset.placed = ""
  }
  return members
}
