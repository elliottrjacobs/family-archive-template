import { describe, expect, it } from "vitest"

import { CARD, layoutBranches } from "./branch-layout"
import { initialCamera } from "./camera"
import { relationsOf } from "./relations"
import type { Person } from "./types"

const person = (id: string, ...parents: string[]): Person => ({
  id, name: id, parents, status: "deceased", sex: "u",
  born: { date: null, place: null }, died: null, bio: "", portrait: null,
})
const relations = relationsOf({
  root: "a", couples: [], people: [
    person("a", "b", "c"), person("b", "d", "e"), person("c", "d"),
    person("d", "f"), person("e"), person("f", "g"), person("g", "a"),
    { ...person("h"), siblings: ["a"] },
  ],
})

describe("horizontal branches", () => {
  it("keeps repeated ancestors on both paths and draws only recorded parentage", () => {
    const { branches, links, layout } = layoutBranches(relations, "a", "ancestors", new Map())
    expect(branches.filter((p) => p.id === "d")).toHaveLength(2)
    expect(layout.nodes.has("g")).toBe(false)
    expect(links).toHaveLength(branches.length - 1)
    for (const { from, to } of links) {
      expect(to.x - from.x).toBeGreaterThan(CARD.width)
      expect(relations.get(from.id).parents).toContain(to.id)
    }
    for (const b of branches) {
      for (const other of branches.filter((n) => n !== b && n.x === b.x)) {
        expect(Math.abs(other.y - b.y)).toBeGreaterThan(CARD.height)
      }
    }
    expect(layoutBranches(relations, "h", "ancestors", new Map()).branches).toHaveLength(1)
  })

  it("folds a single path, allows deeper expansion and stops at cycles", () => {
    const { branches } = layoutBranches(relations, "a", "ancestors", new Map([["a/b", false], ["a/c/d/f", true], ["a/c/d/f/g", true]]))
    expect(branches.map((b) => b.id)).toEqual(["a", "b", "c", "d", "f", "g"])
    expect(branches.at(-1)?.expandable).toBe(false)
  })

  it("can follow children, with the root and the first pair visible on a phone", () => {
    const { layout, branches } = layoutBranches(relations, "d", "descendants", new Map())
    const camera = initialCamera(layout, { w: 375, h: 740 }, layout.opening)
    expect(branches.filter((n) => n.generation === 1).map((n) => n.id)).toEqual(["b", "c"])
    for (const node of branches.filter((n) => n.generation < 2)) {
      const x = (node.x - camera.x) * camera.scale + 375 / 2
      expect(x - CARD.width / 2 * camera.scale).toBeGreaterThan(0)
      expect(x + CARD.width / 2 * camera.scale).toBeLessThan(375)
    }
  })
})
