import { existsSync } from "node:fs"
import { afterEach, expect, it, vi } from "vitest"

import { layoutBranches } from "@/family/branch-layout"
import { TREE } from "@/family/data"
import { layoutHourglass } from "@/family/hourglass-layout"
import { relationsOf } from "@/family/relations"
import { configured, createSessionToken, home, isDemo, passwordMatches, SESSION_MAX_AGE_SECONDS, signedIn } from "./auth"
import { loadArchive } from "./content"

afterEach(() => vi.unstubAllEnvs())

it("keeps the example separate and locks partial configurations", () => {
  vi.stubEnv("FAMILY_ARCHIVE_PASSWORD", "")
  vi.stubEnv("FAMILY_ARCHIVE_SESSION_SECRET", "")
  expect(isDemo()).toBe(true)
  expect(signedIn()).toBe(false)
  vi.stubEnv("FAMILY_ARCHIVE_PASSWORD", "test-only")
  expect(isDemo()).toBe(false)
  expect(configured()).toBe(false)
  expect(passwordMatches("test-only")).toBe(false)
  expect(createSessionToken).toThrow()
  vi.stubEnv("FAMILY_ARCHIVE_SESSION_SECRET", "x".repeat(32))
  expect(passwordMatches("test-only")).toBe(true)
  expect(passwordMatches("wrong")).toBe(false)
  const token = createSessionToken()
  expect(signedIn(token)).toBe(true)
  expect(signedIn(token + "x")).toBe(false)
  expect(signedIn(token, Date.now() + SESSION_MAX_AGE_SECONDS * 1000)).toBe(false)
  vi.stubEnv("FAMILY_ARCHIVE_PASSWORD", "rotated")
  expect(signedIn(token)).toBe(false)
  vi.stubEnv("FAMILY_ARCHIVE_PASSWORD", "")
  expect(isDemo()).toBe(false)
  expect(configured()).toBe(false)
})

it("keeps login redirects on the archive page", () => {
  expect(home("/?view=branches")).toBe("/?view=branches")
  expect(home("//example.org")).toBe("/")
})

for (const dataset of ["example", "content"] as const) {
  if (!existsSync(dataset) && dataset === "content") continue
  it(`validates ${dataset} and draws both layouts`, () => {
    const { family } = loadArchive(dataset)
    const relations = relationsOf(family)
    expect(layoutHourglass(relations, family.root, TREE).nodes.has(family.root)).toBe(true)
    for (const direction of ["ancestors", "descendants"] as const) {
      const chart = layoutBranches(relations, family.root, direction, new Map())
      expect(chart.layout.nodes.has(family.root)).toBe(true)
    }
    for (const person of family.people.filter((p) => p.status !== "deceased")) {
      expect(person.bio).toBe("")
      expect(person.sources).toEqual([])
    }
  })
}
