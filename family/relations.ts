import { sortKey } from "./dates"
import type { Couple, Family, Person } from "./types"

/** Who is related to whom. Pure: no React, no DOM. Built once from the family data. */

export type Relations = ReturnType<typeof relationsOf>

/** Birth order; people with no known birth date keep their place after everyone dated. */
export const byBirth = (a: Person, b: Person) => sortKey(a.born.date).localeCompare(sortKey(b.born.date))

export function relationsOf(family: Family) {
  const people = new Map(family.people.map((person) => [person.id, person]))
  const get = (id: string) => {
    const person = people.get(id)
    if (!person) throw new Error(`Unknown person ${id}`)
    return person
  }
  const children = new Map<string, Person[]>()
  for (const person of family.people) {
    for (const parent of person.parents) children.set(parent, [...(children.get(parent) ?? []), person])
  }
  children.forEach((list) => list.sort(byBirth))

  // Brothers and sisters recorded without a parent in common (the archive has a few).
  const linked = new Map<string, Set<string>>()
  for (const person of family.people) {
    for (const sibling of person.siblings ?? []) {
      if (!people.has(sibling)) continue
      linked.set(person.id, (linked.get(person.id) ?? new Set()).add(sibling))
      linked.set(sibling, (linked.get(sibling) ?? new Set()).add(person.id))
    }
  }

  const parentsOf = (id: string) => get(id).parents.map(get)
  const childrenOf = (id: string) => children.get(id) ?? []
  const couplesOf = (id: string): Couple[] => family.couples.filter((couple) => couple.partners.includes(id))
  const spousesOf = (id: string) => couplesOf(id).map((couple) => get(couple.partners[0] === id ? couple.partners[1] : couple.partners[0]))

  /**
   * The parents a person hangs from on the chart: their own, or, when none are
   * recorded, those of a brother or sister they are linked to.
   */
  const lineParents = (id: string): string[] => {
    const own = get(id).parents
    if (own.length || get(id).inferParentsFromSiblings === false) return own
    for (const sibling of linked.get(id) ?? []) if (get(sibling).parents.length) return get(sibling).parents
    return []
  }

  /** Brothers and sisters in birth order, including the person: children of any parent, plus recorded links. */
  const siblingsWith = (id: string) => {
    const found = new Map<string, Person>([[id, get(id)]])
    for (const parent of lineParents(id)) for (const child of childrenOf(parent)) found.set(child.id, child)
    for (const sibling of linked.get(id) ?? []) found.set(sibling, get(sibling))
    for (const [other] of [...found]) for (const sibling of linked.get(other) ?? []) found.set(sibling, get(sibling))
    return [...found.values()].sort(byBirth)
  }

  function ancestors(id: string, into = new Set<string>()) {
    for (const parent of lineParents(id)) {
      if (into.has(parent)) continue
      into.add(parent)
      ancestors(parent, into)
    }
    return into
  }

  function descendants(id: string, into = new Set<string>()) {
    for (const child of childrenOf(id)) {
      if (into.has(child.id)) continue
      into.add(child.id)
      descendants(child.id, into)
    }
    return into
  }

  /**
   * A person's line: everyone they descend from, everyone descended from them,
   * and the partners of the person and of their descendants (the other parents in that line).
   */
  function lineage(id: string) {
    const down = [id, ...descendants(id)]
    const line = new Set([...ancestors(id), ...down])
    for (const member of down) for (const spouse of spousesOf(member)) line.add(spouse.id)
    return line
  }

  /** Where the arrow keys go in the viewer: up to a parent, down to the eldest child, sideways to siblings. */
  function neighbour(id: string, key: "up" | "down" | "left" | "right"): string | null {
    if (key === "up") return lineParents(id)[0] ?? null
    if (key === "down") return childrenOf(id)[0]?.id ?? null
    const siblings = siblingsWith(id)
    const at = siblings.findIndex((sibling) => sibling.id === id)
    return siblings[at + (key === "left" ? -1 : 1)]?.id ?? null
  }

  return {
    get,
    has: (id: string) => people.has(id),
    all: () => family.people,
    parentsOf,
    lineParents,
    childrenOf,
    couplesOf,
    spousesOf,
    siblingsWith,
    ancestors,
    descendants,
    lineage,
    neighbour,
  }
}
