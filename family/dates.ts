import type { DateText, Person } from "./types"

/**
 * Dates for display. Pure: no React, no DOM. The archive's dates are partial
 * and often qualified: "1924-06-08", "1924-06", "1924", "about 1871",
 * "before 2010-05-06", "after 1935", or a range of years "about 1880–1883".
 */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

export type ParsedDate = {
  qualifier: "" | "about" | "before" | "after"
  year: number
  month: number | null
  day: number | null
  /** The end of a range of years ("1880–1883"). */
  until: number | null
}

const PATTERN = /^(?:(about|before|after) )?(\d{4})(?:-(\d{2})(?:-(\d{2}))?|–(\d{4}))?$/

export function parseDate(text: DateText | null | undefined): ParsedDate | null {
  const match = PATTERN.exec(String(text ?? "").trim())
  if (!match) return null
  const [, qualifier = "", year, month, day, until] = match
  return {
    qualifier: qualifier as ParsedDate["qualifier"],
    year: Number(year),
    month: month ? Number(month) : null,
    day: day ? Number(day) : null,
    until: until ? Number(until) : null,
  }
}

export const isValidDate = (text: DateText) => parseDate(text) !== null

/** The year, the middle of a range; null when unknown. */
export function yearOf(text: DateText | null | undefined): number | null {
  const date = parseDate(text)
  if (!date) return null
  return date.until ? Math.round((date.year + date.until) / 2) : date.year
}

/** Sorts in time order; unknown dates last. */
export function sortKey(text: DateText | null | undefined) {
  const date = parseDate(text)
  if (!date) return "9999"
  const year = date.until ? Math.round((date.year + date.until) / 2) : date.year
  return `${year}-${String(date.month ?? 0).padStart(2, "0")}-${String(date.day ?? 0).padStart(2, "0")}`
}

/** "8 June 1924", "June 1924", "about 1871", "before 6 May 2010", "1880–1883". */
export function formatDate(text: DateText | null | undefined) {
  const date = parseDate(text)
  if (!date) return text ? String(text) : ""
  let core = String(date.year)
  if (date.until) core = `${date.year}–${date.until}`
  else if (date.month && date.day) core = `${date.day} ${MONTHS[date.month - 1]} ${date.year}`
  else if (date.month) core = `${MONTHS[date.month - 1]} ${date.year}`
  return date.qualifier ? `${date.qualifier} ${core}` : core
}

/** A year for captions and lists, keeping estimates visible: "1924", "c. 1871", "before 2010". */
export function shortYear(text: DateText | null | undefined) {
  const date = parseDate(text)
  if (!date) return ""
  const year = yearOf(text)
  if (date.qualifier === "about" || date.until) return `c. ${year}`
  if (date.qualifier) return `${date.qualifier} ${year}`
  return String(year)
}

/** "1924–1998", "c. 1865–1956", "b. 1995", "d. 1950", "1903 – d. before 2010", "1924–?". */
export function lifespan(person: Person) {
  const born = shortYear(person.born.date)
  const died = shortYear(person.died?.date)
  if (born && died) return /^(before|after)/.test(died) ? `${born} – d. ${died}` : `${born}–${died}`
  if (born) return person.status === "deceased" ? `${born}–?` : `b. ${born}`
  if (died) return `d. ${died}`
  return person.status === "living" ? "Living" : ""
}

/** Whole years between two dates, and whether that is only approximate; null when it can't be told. */
export function ageBetween(from: DateText | null | undefined, to: DateText | null | undefined) {
  const a = parseDate(from)
  const b = parseDate(to)
  if (!a || !b || a.qualifier === "before" || a.qualifier === "after" || b.qualifier === "before" || b.qualifier === "after") return null
  const exact = !a.qualifier && !b.qualifier && !a.until && !b.until && a.day !== null && b.day !== null
  if (exact) {
    const age = b.year - a.year - (b.month! < a.month! || (b.month === a.month && b.day! < a.day!) ? 1 : 0)
    return { age, approx: false }
  }
  const age = (yearOf(to) ?? 0) - (yearOf(from) ?? 0)
  return { age, approx: true }
}

/** Age at death, or null while living or when either date is unknown. */
export const ageAtDeath = (person: Person) => (person.died ? ageBetween(person.born.date, person.died.date) : null)
