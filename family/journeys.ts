import { sortKey, yearOf } from "./dates"
import type { Memory, Person, Stop } from "./types"

/**
 * Where people were born, lived and died, as stops on a journey with
 * coordinates, and which memories belong to whom. Pure: no React, no DOM.
 */

export function stopsOf(person: Person, places: Record<string, [number, number]>): Stop[] {
  // Places without coordinates (unknown, or only a country) are left off the map.
  const stops: Stop[] = []
  const add = (kind: Stop["kind"], place: string | null | undefined, date: string | null, note?: string | null) => {
    const at = place ? places[place] : undefined
    if (place && at) stops.push({ kind, place, year: yearOf(date), date, note, at })
  }
  add("born", person.born.place, person.born.date, person.born.note)
  for (const stop of [...(person.lived ?? [])].sort((a, b) => a.year - b.year)) add("lived", stop.place, String(stop.year), stop.note)
  if (person.died) add("died", person.died.place, person.died.date, person.died.note)
  return stops
}

/** The legs of a journey: each move from one place to a different one. */
export function legsOf(stops: Stop[]) {
  const legs: { from: Stop; to: Stop }[] = []
  for (let i = 1; i < stops.length; i++) {
    const from = legs.length ? legs[legs.length - 1].to : stops[0]
    if (stops[i].place !== from.place) legs.push({ from, to: stops[i] })
  }
  return legs
}

/** The places of a journey, once each, in the order first reached, with every stop made there. */
export function placesOf(stops: Stop[]) {
  const byPlace = new Map<string, Stop[]>()
  for (const stop of stops) byPlace.set(stop.place, [...(byPlace.get(stop.place) ?? []), stop])
  return [...byPlace.values()]
}

/** Memories that a person is in, oldest first. */
export function memoriesOf(id: string, memories: Memory[]) {
  return memories.filter((memory) => memory.people.includes(id)).sort((a, b) => a.year - b.year)
}

/** The middle of a set of points on the globe (by averaging unit vectors), as [lat, lon]. */
export function centroid(points: [number, number][]): [number, number] {
  let x = 0
  let y = 0
  let z = 0
  for (const [lat, lon] of points) {
    const a = (lat * Math.PI) / 180
    const b = (lon * Math.PI) / 180
    x += Math.cos(a) * Math.cos(b)
    y += Math.cos(a) * Math.sin(b)
    z += Math.sin(a)
  }
  const lon = Math.atan2(y, x)
  const lat = Math.atan2(z, Math.hypot(x, y))
  return [(lat * 180) / Math.PI, (lon * 180) / Math.PI]
}

/** The largest angle in degrees between the centroid and any point: how far a journey spreads. */
export function spread(points: [number, number][], center: [number, number]) {
  const unit = ([lat, lon]: [number, number]) => {
    const a = (lat * Math.PI) / 180
    const b = (lon * Math.PI) / 180
    return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)]
  }
  const c = unit(center)
  return Math.max(0, ...points.map((p) => {
    const u = unit(p)
    return (Math.acos(Math.max(-1, Math.min(1, u[0] * c[0] + u[1] * c[1] + u[2] * c[2]))) * 180) / Math.PI
  }))
}

/** Everyone grouped by where they were born (when that place is on the map), biggest groups first, each group in birth order. */
export function birthplaces(people: Person[], places: Record<string, [number, number]>) {
  const groups = new Map<string, Person[]>()
  for (const person of people) {
    const place = person.born.place
    if (place && places[place]) groups.set(place, [...(groups.get(place) ?? []), person])
  }
  return [...groups.entries()]
    .map(([place, group]) => ({ place, at: places[place], people: group.sort((a, b) => sortKey(a.born.date).localeCompare(sortKey(b.born.date))) }))
    .sort((a, b) => b.people.length - a.people.length || a.place.localeCompare(b.place))
}

export type PlaceFilter = "all" | Stop["kind"]
export type FamilyPlace = { place: string; at: [number, number]; people: Person[]; near?: boolean }

/** Everyone with a recorded birth, residence or death here, counted once per place. */
export function familyPlaces(people: Person[], places: Record<string, [number, number]>, filter: PlaceFilter = "all"): FamilyPlace[] {
  const groups = new Map<string, Map<string, Person>>()
  for (const person of people) {
    for (const stop of stopsOf(person, places)) {
      if (filter !== "all" && stop.kind !== filter) continue
      if (!groups.has(stop.place)) groups.set(stop.place, new Map())
      groups.get(stop.place)!.set(person.id, person)
    }
  }
  return [...groups.entries()].map(([place, group]) => ({
    place, at: places[place], people: [...group.values()].sort((a, b) => sortKey(a.born.date).localeCompare(sortKey(b.born.date)) || a.name.localeCompare(b.name)),
  })).sort((a, b) => b.people.length - a.people.length || a.place.localeCompare(b.place))
}

/** Regions have representative coordinates, not a known town or street. */
export function isApproximatePlace(place: string) {
  return place.includes(" County,") || ["Hungary", "Illinois", "Iowa", "Lithuania", "Panama"].includes(place)
}

/** Every move anyone made, once per pair of places. */
export function everyLeg(people: Person[], places: Record<string, [number, number]>) {
  const legs = new Map<string, { from: [number, number]; to: [number, number] }>()
  for (const person of people) {
    for (const leg of legsOf(stopsOf(person, places))) {
      const key = [leg.from.place, leg.to.place].sort().join("→")
      if (!legs.has(key)) legs.set(key, { from: leg.from.at, to: leg.to.at })
    }
  }
  return [...legs.values()]
}
