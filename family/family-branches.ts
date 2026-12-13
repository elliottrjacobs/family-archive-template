import type { Relations } from "./relations"

type Branch = { side: "Paternal" | "Maternal"; via: string }

/** Find the nearest connection through either parent, including relatives by
 * marriage. A route describes where to look in the tree, not a claim of descent.
 * Visit both parents first so a marriage never moves one to the other's side. */
export function familyBranches(relations: Relations, root: string) {
  const branches = new Map<string, Branch>()
  const links = new Map<string, Set<string>>()
  function connect(a: string, b: string) {
    if (a === root || b === root || !relations.has(b)) return
    if (!links.has(a)) links.set(a, new Set())
    if (!links.has(b)) links.set(b, new Set())
    links.get(a)?.add(b)
    links.get(b)?.add(a)
  }
  for (const person of relations.all()) {
    for (const id of [...person.parents, ...(person.siblings ?? [])]) connect(person.id, id)
    for (const spouse of relations.spousesOf(person.id)) connect(person.id, spouse.id)
  }
  for (const parent of relations.parentsOf(root)) {
    if (parent.sex === "u") continue
    branches.set(parent.id, { side: parent.sex === "m" ? "Paternal" : "Maternal", via: root })
  }
  // Map iteration includes newly appended relatives in order of distance.
  for (const [via, { side }] of branches) {
    for (const id of links.get(via) ?? []) {
      if (!branches.has(id)) branches.set(id, { side, via })
    }
  }
  return branches
}
