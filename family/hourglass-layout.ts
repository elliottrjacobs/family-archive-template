import { createChart, elbow, type ChartOptions } from "./chart"
import type { Relations } from "./relations"
import type { DescentLink, Node, TreeLayout } from "./types"

/**
 * The family seen from one person ("home"): their ancestors above them, each
 * ancestor with their brothers and sisters beside them, and descendants below
 * everyone wherever there is room. Pure: no React, no DOM.
 *
 * A real family with four grandparent lines can't be drawn whole without
 * crossing lines, so each ancestor's brothers and sisters sit on the outer side
 * (a husband's to his left, a wife's to her right), and their descendants hang
 * below them only as far down as the gap they sit in stays open. Where a gap
 * closes (it reaches a married couple further down the line), those
 * descendants are left off, and the tile counts them (`Node.hidden`); viewing
 * the tree from that person shows them.
 *
 * Steps: find the line of ancestors (the trunk), give each a side, build the
 * row order region by region (which keeps every line uncrossed), then place
 * the rows horizontally by alternately centering parents over children and
 * children under parents, keeping the order and the gaps (pool-adjacent-
 * violators on each row). Lines are drawn last, with descent lines that share
 * a band between rows stacked on separate lanes.
 */

type Side = "left" | "right" | "root"
/** Rows of node ids per level (0 = home's row, + up, − down). */
type Rows = Map<number, string[]>

const append = (rows: Rows, level: number, ids: string[]) => {
  if (ids.length) rows.set(level, [...(rows.get(level) ?? []), ...ids])
}
const concat = (...parts: (Rows | undefined)[]) => {
  const out: Rows = new Map()
  for (const part of parts) part?.forEach((ids, level) => append(out, level, ids))
  return out
}

export function layoutHourglass(relations: Relations, home: string, o: ChartOptions): TreeLayout {
  const placed = new Set<string>()
  const level = new Map<string, number>()
  const borrowed = new Set<string>() // children hung from a sibling's parents
  const sex = (id: string) => relations.get(id).sex
  /** Parents shown above a person, father first. */
  const parentsOf = (id: string) => {
    const ids = relations.lineParents(id)
    if (!relations.get(id).parents.length && ids.length) borrowed.add(id)
    return [...ids].sort((a, b) => (sex(a) === sex(b) ? 0 : sex(a) === "m" ? -1 : sex(b) === "m" ? 1 : 0))
  }

  // ---------------------------------------------------------------- trunk
  const side = new Map<string, Side>([[home, "root"]])
  const childOf = new Map<string, string>()
  const trunk = [home]
  level.set(home, 0)
  placed.add(home)
  for (let i = 0; i < trunk.length; i++) {
    const child = trunk[i]
    const parents = parentsOf(child).filter((p) => !placed.has(p))
    parents.forEach((parent, index) => {
      placed.add(parent)
      trunk.push(parent)
      level.set(parent, level.get(child)! + 1)
      childOf.set(parent, child)
      side.set(parent, parents.length === 2 ? (index === 0 ? "left" : "right") : sex(parent) === "f" ? "right" : "left")
    })
  }

  /** The lowest level a trunk person's outer gap stays open to (−Infinity: all the way down). */
  const floor = (id: string) => {
    let at = childOf.get(id)
    while (at !== undefined) {
      if (at === home) return -Infinity
      if (side.get(at) !== side.get(id)) return level.get(at)! + 1
      at = childOf.get(at)
    }
    return -Infinity
  }

  // ---------------------------------------------------------------- descendant blocks
  /**
   * A person with their partners on one row and their children's blocks below,
   * down to `lowest`. Returns the rows, left to right.
   */
  function block(id: string, at: number, lowest: number): Rows {
    placed.add(id)
    level.set(id, at)
    const partners = relations.spousesOf(id).map((s) => s.id).filter((s) => !placed.has(s))
    for (const partner of partners) {
      placed.add(partner)
      level.set(partner, at)
    }
    const rows: Rows = new Map([[at, [id, ...partners]]])
    const kids = relations.childrenOf(id).filter((kid) => !placed.has(kid.id))
    if (at - 1 < lowest) return rows
    return concat(rows, ...kids.map((kid) => block(kid.id, at - 1, lowest)))
  }

  // ---------------------------------------------------------------- row order
  /** Everything owned by a trunk person: their ancestors above, and their brothers and sisters beside them. */
  function region(id: string): Rows {
    const at = level.get(id)!
    const s = side.get(id)!
    const parents = trunk.filter((p) => childOf.get(p) === id).sort((a, b) => (side.get(a) === "left" ? -1 : side.get(b) === "left" ? 1 : 0))
    const above = parents.map(region)
    const own: Rows = new Map()

    if (s === "root") {
      // Home's row: brothers and sisters in birth order, home's partners right after home.
      const row = relations.siblingsWith(id).map((p) => p.id).filter((p) => p === id || !placed.has(p))
      for (const sibling of row) if (sibling !== id) placed.add(sibling)
      const blocks = row.map((sibling) => {
        placed.delete(sibling)
        return block(sibling, at, -Infinity)
      })
      blocks.forEach((b) => b.forEach((ids, l) => append(own, l, ids)))
    } else {
      const lowest = floor(id)
      const partnerInTrunk = trunk.find((p) => p !== id && childOf.get(p) === childOf.get(id))
      const extras = relations.spousesOf(id).map((p) => p.id).filter((p) => p !== partnerInTrunk && !placed.has(p))
      extras.forEach((p) => {
        placed.add(p)
        level.set(p, at)
      })
      const siblings = relations.siblingsWith(id).map((p) => p.id).filter((p) => p !== id && !placed.has(p))
      siblings.forEach((p) => placed.add(p))
      const blocks = siblings.map((sibling) => {
        placed.delete(sibling)
        return block(sibling, at, lowest)
      })
      const beside = concat(...blocks)
      if (s === "left") {
        append(own, at, [...(beside.get(at) ?? []), ...extras, id])
      } else {
        append(own, at, [id, ...extras, ...(beside.get(at) ?? [])])
      }
      beside.forEach((ids, l) => l !== at && append(own, l, ids))
    }

    const left = above[parents.findIndex((p) => side.get(p) === "left")]
    const right = above[parents.findIndex((p) => side.get(p) === "right")]
    return concat(left, own, right)
  }

  const rows = region(home)

  // ---------------------------------------------------------------- relations among the placed
  const married = (a: string, b: string) => relations.spousesOf(a).some((s) => s.id === b)
  const shownParents = (id: string) => parentsOf(id).filter((p) => level.get(p) === level.get(id)! + 1 && rows.get(level.get(p)!)?.includes(p))

  // Units: neighbours on a row who are married to each other move together.
  type Unit = { ids: string[]; width: number }
  const top = Math.max(...rows.keys())
  const bottom = Math.min(...rows.keys())
  const units = new Map<number, Unit[]>()
  for (let l = top; l >= bottom; l--) {
    const list: Unit[] = []
    for (const id of rows.get(l) ?? []) {
      const last = list[list.length - 1]
      if (last && married(last.ids[last.ids.length - 1], id)) last.ids.push(id)
      else list.push({ ids: [id], width: 0 })
    }
    for (const unit of list) unit.width = unit.ids.length * o.tile + (unit.ids.length - 1) * o.coupleGap
    units.set(l, list)
  }
  const familyKey = (id: string) => shownParents(id).join("+") || `self:${id}`
  const gapBetween = (a: Unit, b: Unit) => {
    const sameFamily = a.ids.some((x) => b.ids.some((y) => familyKey(x) === familyKey(y) && !familyKey(x).startsWith("self")))
    return sameFamily ? o.siblingGap : o.siblingGap * 1.6
  }

  // ---------------------------------------------------------------- horizontal placement
  const x = new Map<string, number>() // left edge of each unit's first tile
  const unitX = new Map<Unit, number>()
  for (const [, list] of units) {
    let cursor = 0
    list.forEach((unit, i) => {
      if (i) cursor += gapBetween(list[i - 1], unit)
      unitX.set(unit, cursor)
      cursor += unit.width
    })
    const shift = -cursor / 2
    list.forEach((unit) => unitX.set(unit, unitX.get(unit)! + shift))
  }
  const sync = () => {
    for (const [, list] of units) for (const unit of list) unit.ids.forEach((id, i) => x.set(id, unitX.get(unit)! + i * (o.tile + o.coupleGap)))
  }
  sync()
  const center = (id: string) => x.get(id)! + o.tile / 2
  /** Where a line down to a child starts: the middle of the parents' marriage line, or under a single parent. */
  const anchor = (parents: string[]) => (parents.length > 1 ? (center(parents[0]) + center(parents[1])) / 2 : center(parents[0]))

  /** Places a row's units as close to their wanted positions as order and gaps allow (pool adjacent violators). */
  function settle(list: Unit[], wanted: (number | null)[]) {
    const offsets: number[] = []
    let sum = 0
    list.forEach((unit, i) => {
      if (i) sum += gapBetween(list[i - 1], unit)
      offsets.push(sum)
      sum += unit.width
    })
    type Pool = { total: number; weight: number; count: number }
    const pools: Pool[] = []
    list.forEach((unit, i) => {
      const want = wanted[i] ?? unitX.get(unit)!
      const weight = wanted[i] === null ? 0.05 : unit.ids.length
      pools.push({ total: (want - offsets[i]) * weight, weight, count: 1 })
      while (pools.length > 1) {
        const b = pools[pools.length - 1]
        const a = pools[pools.length - 2]
        if (a.total / a.weight <= b.total / b.weight) break
        pools.splice(-2, 2, { total: a.total + b.total, weight: a.weight + b.weight, count: a.count + b.count })
      }
    })
    let i = 0
    for (const pool of pools) {
      for (let k = 0; k < pool.count; k++, i++) unitX.set(list[i], pool.total / pool.weight + offsets[i])
    }
    sync()
  }

  /**
   * From above: each family's children packed together and centered under their
   * parents; a unit between two families (a married couple from two lines) splits the difference.
   */
  function down(l: number) {
    const list = units.get(l)!
    const wants = new Map<Unit, number[]>()
    const families = new Map<string, string[]>()
    for (const id of rows.get(l)!) {
      const parents = shownParents(id)
      if (parents.length) families.set(parents.join("+"), [...(families.get(parents.join("+")) ?? []), id])
    }
    for (const [key, kids] of families) {
      const members = list.filter((unit) => unit.ids.some((id) => kids.includes(id)))
      // The family's units side by side at their smallest gaps; where each child's tile would be.
      const offset = new Map<Unit, number>()
      let cursor = 0
      members.forEach((unit, i) => {
        if (i) cursor += gapBetween(members[i - 1], unit)
        offset.set(unit, cursor)
        cursor += unit.width
      })
      const tileAt = (kid: string) => {
        const unit = members.find((u) => u.ids.includes(kid))!
        return offset.get(unit)! + unit.ids.indexOf(kid) * (o.tile + o.coupleGap) + o.tile / 2
      }
      const middle = (Math.min(...kids.map(tileAt)) + Math.max(...kids.map(tileAt))) / 2
      const start = anchor(key.split("+")) - middle
      for (const unit of members) wants.set(unit, [...(wants.get(unit) ?? []), start + offset.get(unit)!])
    }
    settle(list, list.map((unit) => (wants.has(unit) ? avg(wants.get(unit)!) : null)))
  }

  /** From below: each couple (or single parent) centered over their children. */
  function up(l: number) {
    const list = units.get(l)!
    const below = rows.get(l - 1) ?? []
    const wanted = list.map((unit) => {
      const families = new Map<string, string[]>()
      for (const kid of below) {
        const parents = shownParents(kid)
        if (parents.length && parents.every((p) => unit.ids.includes(p))) families.set(parents.join("+"), [...(families.get(parents.join("+")) ?? []), kid])
      }
      const shifts = [...families].map(([key, kids]) => (Math.min(...kids.map(center)) + Math.max(...kids.map(center))) / 2 - anchor(key.split("+")))
      return shifts.length ? unitX.get(unit)! + avg(shifts) : null
    })
    settle(list, wanted)
  }

  for (let round = 0; round < 24; round++) {
    for (let l = top - 1; l >= bottom; l--) down(l)
    for (let l = bottom + 1; l <= top; l++) up(l)
  }
  for (let l = top - 1; l >= bottom; l--) down(l)

  // ---------------------------------------------------------------- chart
  const minX = Math.min(...x.values())
  const chart = createChart(o)
  const generation = (l: number) => top - l
  for (const [l, list] of units) {
    for (const unit of list) {
      unit.ids.forEach((id, i) => {
        chart.put(id, x.get(id)! - minX, generation(l))
        if (i) chart.marry(unit.ids[i - 1], id, x.get(unit.ids[i - 1])! - minX, generation(l))
      })
    }
  }

  // Descent lines, with buses that would overlap in a band moved onto separate lanes.
  const tileHeight = o.tile * 1.25
  const rowPitch = tileHeight + o.caption + o.rowGap
  const descents: DescentLink[] = []
  for (let l = top; l > bottom; l--) {
    const families = new Map<string, string[]>()
    for (const kid of rows.get(l - 1) ?? []) {
      const parents = shownParents(kid)
      if (parents.length) families.set(parents.join("+"), [...(families.get(parents.join("+")) ?? []), kid])
    }
    const spans = [...families].map(([key, kids]) => {
      const parents = key.split("+")
      const from = anchor(parents) - minX
      const xs = kids.map((kid) => center(kid) - minX)
      return { parents, kids, from, lo: Math.min(from, ...xs), hi: Math.max(from, ...xs), lane: 0 }
    })
    spans.sort((a, b) => a.lo - b.lo)
    const laneEnds: number[] = []
    for (const span of spans) {
      let lane = laneEnds.findIndex((end) => end < span.lo - 10)
      if (lane < 0) lane = laneEnds.length
      laneEnds[lane] = span.hi
      span.lane = lane
    }
    const lanes = Math.max(1, laneEnds.length)
    const g = generation(l)
    const rowTop = g * rowPitch
    const fromBelowCaption = rowTop + tileHeight + o.caption
    for (const span of spans) {
      const busY = fromBelowCaption + o.rowGap / 2 + (span.lane - (lanes - 1) / 2) * Math.min(14, (o.rowGap - 24) / lanes)
      const fromY = span.parents.length > 1 ? rowTop + tileHeight / 2 : fromBelowCaption
      for (const kid of span.kids) {
        descents.push({
          parents: span.parents,
          child: kid,
          d: elbow(span.from, fromY, center(kid) - minX, busY, (g + 1) * rowPitch, o.elbow),
          ...(borrowed.has(kid) ? { dashed: true } : {}),
        })
      }
    }
  }

  // Relatives left off this chart: parents and children with no tile here.
  const nodes = new Map<string, Node>()
  for (const [id, node] of chart.nodes) {
    const missing = [...relations.lineParents(id), ...relations.childrenOf(id).map((kid) => kid.id)].filter((other) => !chart.nodes.has(other))
    nodes.set(id, missing.length ? { ...node, hidden: new Set(missing).size } : node)
  }

  const homeNode = nodes.get(home)!
  const lowestRow = Math.max(...[...nodes.values()].map((node) => node.generation))
  const homeBottom = [...relations.descendants(home)].reduce((deepest, id) => Math.max(deepest, nodes.get(id)?.generation ?? 0), homeNode.generation)
  const width = Math.max(...[...nodes.values()].map((node) => node.x)) + o.tile
  return {
    nodes,
    opening: { x: homeNode.x + o.tile / 2, y: chart.captionBottom(homeBottom), edge: "bottom" },
    marriages: chart.marriages,
    descents,
    width,
    height: (lowestRow + 1) * rowPitch - o.rowGap,
  }
}

const avg = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length
