import { yearOf } from "./dates"
import type { ArchiveData, Couple, Family, Memory, Person, Story } from "./types"

/**
 * The archive's data, handed over once by the page (see lib/content.ts and
 * family-archive.tsx). Modules read these live bindings after `setArchive`.
 */
export let family: Family = { root: "", people: [], couples: [] }
export let people: Person[] = []
export let memories: Memory[] = []
export let stories: Story[] = []
/** Latitude and longitude of every place named in the archive. */
export let places: Record<string, [number, number]> = {}
let byId = new Map<string, Person>()

export function setArchive(data: ArchiveData) {
  if (family === data.family) return
  family = data.family
  people = data.family.people
  memories = data.memories
  stories = data.stories
  places = data.places
  byId = new Map(people.map((person) => [person.id, person]))
  placeholders.clear()
}

export const couplesOf = (id: string): Couple[] => family.couples.filter((couple) => couple.partners.includes(id))

/** Coordinates of a place, or null when it isn't on the map (unknown, or only a country). */
export const placeAt = (place: string | null | undefined): [number, number] | null => (place ? (places[place] ?? null) : null)

export const memoryImage = (id: string) => (memories.find((memory) => memory.id === id) as { src?: string } | undefined)?.src ?? ""
export const memoryThumb = (id: string) => (memories.find((memory) => memory.id === id) as { thumb?: string } | undefined)?.thumb ?? ""

/**
 * Portraits: the photo when there is one, otherwise a drawn card with the
 * person's initials, toned for the years they lived (sepia, silver, paper).
 */
export const portrait = (id: string) => byId.get(id)?.portrait?.full ?? placeholder(id)
export const portraitThumb = (id: string) => byId.get(id)?.portrait?.thumb ?? placeholder(id)
export const hasPortrait = (id: string) => Boolean(byId.get(id)?.portrait)

const placeholders = new Map<string, string>()
// Drawn light; in dark mode family-archive.css inverts them to dark card stock
// with pale ink (same hue), so one image serves both themes without a flash.
const TONES: [number, string, string, string][] = [
  // [born before, paper, frame, ink]
  [1900, "#e7dcc8", "#d6c7ac", "#6e5d45"],
  [1940, "#ebe3d5", "#dbcfbb", "#5f5446"],
  [1970, "#e6e5e1", "#d3d1cb", "#55534d"],
  [Infinity, "#eceae5", "#dad7d0", "#57554f"],
]

export function initials(name: string) {
  const words = name
    .replace(/[“"(].*?[”")]/g, " ")
    .replace(/^(mrs?|ms|dr)\.?\s+/i, "")
    .split(/\s+/)
    .filter((word) => /^[A-Za-z]/.test(word))
  if (!words.length) return "?"
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase()
}

function placeholder(id: string) {
  const cached = placeholders.get(id)
  if (cached) return cached
  const person = byId.get(id)
  const year = yearOf(person?.born.date) ?? yearOf(person?.died?.date) ?? (person?.status === "deceased" ? 1900 : 1990)
  const [, paper, frame, ink] = TONES.find(([before]) => year < before)!
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 350">` +
    `<rect width="280" height="350" fill="${paper}"/>` +
    `<rect x="14" y="14" width="252" height="322" rx="6" fill="none" stroke="${frame}" stroke-width="2"/>` +
    `<text x="140" y="196" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="88" letter-spacing="4" fill="${ink}" fill-opacity="0.72">${initials(person?.name ?? "")}</text>` +
    `</svg>`
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  placeholders.set(id, url)
  return url
}

export const SLUG = "family-archive"

/** Portraits are 4:5, like the files in content/media/portraits/. */
export const PORTRAIT_ASPECT = 4 / 5

/** Tree geometry, in tree pixels at 100% zoom. */
export const TREE = {
  tile: 132,
  caption: 44,
  /** Gap between partners; the marriage line crosses it. */
  coupleGap: 40,
  /** Gap between neighbouring siblings' families. */
  siblingGap: 44,
  rowGap: 88,
  /** Corner radius of the elbows where descent lines turn. */
  elbow: 12,
  /** Margin around the tree that the camera may still show. */
  margin: 120,
}

/** From one person's point of view each caption has a third line (how they are related), so rows are taller. */
export const POV_TREE = { ...TREE, caption: 62 }

/** Motion constants, after Lou Motion's curves and timings. */
export const BEZIER = {
  glide: [0.16, 1, 0.3, 1],
  close: [0.4, 0, 0.2, 1],
  inner: [0.22, 0.61, 0.2, 1],
  ambient: [0.33, 0, 0.2, 1],
} as const

/** Sampled spring: peaks at 1.0804, base duration 620ms. */
export const SPRING_SAMPLES = [
  0, 0.0512, 0.175, 0.3343, 0.5013, 0.6576, 0.7918, 0.899, 0.9783, 1.032, 1.0638, 1.0784, 1.0804, 1.074, 1.0628,
  1.0495, 1.0362, 1.024, 1.0138, 1.0059, 1.0002, 0.9964, 0.9943, 0.9935, 0.9936, 0.9943, 0.9953, 0.9963, 0.9974,
  0.9983, 0.9991, 0.9997, 1.0001, 1.0004, 1.0005, 1.0005, 1,
]
export const SPRING_MS = 620

export const CAMERA = {
  dragThreshold: 6,
  velocityBlend: 0.6,
  decay: 0.945,
  frameMs: 16.67,
  restSpeed: 0.03,
  maxFrameMs: 50,
  wheelSpring: 10,
  /** Ctrl/pinch wheel: zoom factor per pixel of wheel delta. */
  wheelZoom: 0.01,
  /** Camera moves to a person (jumping between relatives, Fit) on the glide curve. */
  moveMs: 760,
  minScale: 0.3,
  maxScale: 2,
  /** Under this fitted zoom (phones) the tree opens on the oldest couple instead of fitting. */
  readableScale: 0.4,
  phoneScale: 0.72,
  buttonStep: 1.25,
}

/** The map: a dotted globe (cobe), its camera limits, and how pins and journeys sit on it. */
export const GLOBE = {
  /** Markers and pins sit this far above the surface (COBE's markerElevation). */
  lift: 0.02,
  maxTilt: 1.2,
  /** Globe radius limits and the opening size, as a share of the screen's shorter side. */
  minRadius: 0.32,
  maxRadius: 1.4,
  homeRadius: 0.44,
  home: [42, -30] as [number, number],
  /** Framing a journey: its spread fills this share of the screen; a single place counts as this many degrees. */
  frameShare: 0.3,
  minSpread: 6,
  /** Drag: radians per pixel are 1 / the globe's radius in pixels; flings decay like the tree's. */
  moveMs: 1100,
  mapSamples: 36000,
  /** Pins closer than this (px) merge into one cluster. */
  clusterPx: 44,
  /** Journey cards closer than this (px) fan out sideways. */
  cardPx: 116,
  pin: 40,
  /** Tree → map: portraits fly to their birthplaces while the views cross-fade. */
  switchMs: 900,
}

/** Entrance: generations rise in one after another, then the lines draw. */
export const INTRO = { ms: 630, generationMs: 110, lineDelayMs: 240, lineMs: 700 }

/** Everyone outside the highlighted line fades back to this. */
export const DIMMED = 0.28

export const VIEWER = {
  openMs: 820,
  closeMs: 360,
  fallbackOpenMs: 640,
  fallbackCloseMs: 240,
  fallbackRise: 18,
  innerFrom: 1.045,
  innerMs: 1700,
  radius: 16,
  tileRadius: 12,
  switchFadeMs: 200,
  switchMs: 640,
  switchOffset: 22,
  switchInnerFrom: 1.03,
  switchInnerMs: 1300,
}

/** Bio reveal: words rise out of clipped wrappers, line by line. */
export const TEXT = { ms: 720, lineMs: 167, wordMs: 18, openDelayMs: 300, switchDelayMs: 30 }
