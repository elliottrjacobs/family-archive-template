import type { Relations } from "./relations"
import type { Person } from "./types"

/**
 * How someone is related to "me", in everyday words: Father, Great-aunt,
 * Second cousin once removed, Sister-in-law. Blood relations are found
 * through the nearest shared ancestor; partners through the person they
 * married. Pure: no React, no DOM.
 */

const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth"]
const TIMES = ["", "once", "twice", "three times", "four times"]

/** "Great-", "Great-great-" or "3× great-" before a word, for `greats` greats. */
function greats(count: number, word: string) {
  if (count <= 0) return word
  if (count === 1) return `Great-${word.toLowerCase()}`
  return `${count}× great-${word.toLowerCase()}`
}

/** The word for a man or a woman; for someone whose sex isn't recorded, the neutral one. */
const NEUTRAL: Record<string, string> = {
  Father: "Parent",
  Grandfather: "Grandparent",
  Son: "Child",
  Grandson: "Grandchild",
  Brother: "Sibling",
  Nephew: "Nephew or niece",
  Uncle: "Uncle or aunt",
  Husband: "Spouse",
  husband: "spouse",
}
const by = (person: Person, male: string, female: string) => (person.sex === "m" ? male : person.sex === "f" ? female : (NEUTRAL[male] ?? male))

/** Steps up from a person to each of their ancestors, the person included at 0. */
function stepsUp(relations: Relations, id: string) {
  const steps = new Map<string, number>([[id, 0]])
  const walk = (at: string, depth: number) => {
    for (const parent of relations.lineParents(at)) {
      if ((steps.get(parent) ?? Infinity) <= depth + 1) continue
      steps.set(parent, depth + 1)
      walk(parent, depth + 1)
    }
  }
  walk(id, 0)
  // Explicit sibling testimony supports aunt/cousin labels even when no parent
  // is named. These comparison keys never create people or parent edges.
  for (const [ancestor, depth] of [...steps]) {
    for (const sibling of relations.siblingsWith(ancestor)) {
      if (sibling.id === ancestor) continue
      const key = `sibling:${[ancestor, sibling.id].sort().join("+")}`
      steps.set(key, Math.min(steps.get(key) ?? Infinity, depth + 1))
    }
  }
  return steps
}

/** The blood relation of `id` to `me`, or null when they share no ancestor in the archive. */
export function bloodRelation(relations: Relations, me: string, id: string): string | null {
  const mine = stepsUp(relations, me)
  const theirs = stepsUp(relations, id)
  let best: [number, number] | null = null
  for (const [ancestor, up] of mine) {
    const down = theirs.get(ancestor)
    if (down !== undefined && (!best || up + down < best[0] + best[1])) best = [up, down]
  }
  if (!best) return null
  const [up, down] = best
  const person = relations.get(id)
  if (up === 0 && down === 0) return "You"
  if (down === 0) return up === 1 ? by(person, "Father", "Mother") : greats(up - 2, by(person, "Grandfather", "Grandmother"))
  if (up === 0) return down === 1 ? by(person, "Son", "Daughter") : greats(down - 2, by(person, "Grandson", "Granddaughter"))
  if (up === 1 && down === 1) return by(person, "Brother", "Sister")
  if (up === 1) return greats(down - 2, by(person, "Nephew", "Niece"))
  if (down === 1) return greats(up - 2, by(person, "Uncle", "Aunt"))
  const degree = Math.min(up, down) - 1
  const removed = Math.abs(up - down)
  const cousin = `${ORDINALS[degree - 1] ?? `${degree}th`} cousin`
  return removed ? `${cousin} ${TIMES[removed] ?? `${removed} times`} removed` : cousin
}

/**
 * How `id` is related to `me`, by blood or by marriage. Everyone on the site is
 * connected to the tree, so anyone who is not a blood relative is linked
 * through at least one marriage: the fallback is "Relative by marriage".
 */
export function relationTo(relations: Relations, me: string, id: string): string {
  const blood = bloodRelation(relations, me, id)
  if (blood) return blood
  const person = relations.get(id)
  const ownCouple = relations.couplesOf(me).find((couple) => couple.partners.includes(id))
  if (ownCouple) return ownCouple.kind === "partner" ? "Partner" : by(person, "Husband", "Wife")

  // Married to one of my relatives.
  for (const spouse of relations.spousesOf(id)) {
    const theirs = bloodRelation(relations, me, spouse.id)
    if (!theirs) continue
    if (relations.couplesOf(id).some((couple) => couple.kind === "partner" && couple.partners.includes(spouse.id))) return `${theirs}’s partner`
    const inLaw: Record<string, string> = {
      Brother: by(person, "Brother", "Sister") + "-in-law",
      Sister: by(person, "Brother", "Sister") + "-in-law",
      Sibling: by(person, "Brother", "Sister") + "-in-law",
      Son: by(person, "Son", "Daughter") + "-in-law",
      Daughter: by(person, "Son", "Daughter") + "-in-law",
      Child: by(person, "Son", "Daughter") + "-in-law",
      Uncle: by(person, "Uncle", "Aunt"),
      Aunt: by(person, "Uncle", "Aunt"),
      "Uncle or aunt": by(person, "Uncle", "Aunt"),
    }
    return inLaw[theirs] ?? `${theirs}’s ${by(person, "husband", "wife")}`
  }

  // A blood relative of my partner.
  for (const partner of relations.spousesOf(me)) {
    const theirs = bloodRelation(relations, partner.id, id)
    if (!theirs) continue
    if (relations.couplesOf(me).some((couple) => couple.kind === "partner" && couple.partners.includes(partner.id))) return `Partner’s ${theirs.toLowerCase()}`
    if (["Father", "Mother", "Parent", "Brother", "Sister", "Sibling"].includes(theirs)) return `${theirs}-in-law`
    return "Relative by marriage"
  }
  return "Relative by marriage"
}
