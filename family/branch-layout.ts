import type { Relations } from "./relations"
import type { Node, TreeLayout } from "./types"

export type Direction = "ancestors" | "descendants"
export const CARD = { width: 184, height: 60 }
const column = CARD.width + 94
const row = CARD.height + 18
const margin = 16

type Branch = Node & { path: string; expandable: boolean; expanded: boolean }
type Link = { from: Branch; to: Branch }

/**
 * A leaf takes one row. A fork sits half way between its outermost children.
 * A shared ancestor can appear on both paths. Only a cycle within a path is
 * invalid. Use recorded links only, never parents inferred from a sibling.
 */
export function layoutBranches(relations: Relations, root: string, direction: Direction, folds: ReadonlyMap<string, boolean>) {
  const nodes = new Map<string, Branch>()
  const branches: Branch[] = []
  const links: Link[] = []
  const trail = new Set<string>()
  const next = direction === "ancestors" ? relations.parentsOf : relations.childrenOf
  let leaves = 0
  let depth = 0

  function visit(id: string, generation: number, path: string): Branch {
    trail.add(id)
    const relatives = next(id).filter((p) => !trail.has(p.id))
    const expanded = relatives.length > 0 && (folds.get(path) ?? generation < 3)
    const x = margin + CARD.width / 2 + generation * column
    const node = { id, path, generation, x, y: 0, expandable: !!relatives.length, expanded }
    branches.push(node)
    if (!nodes.has(id)) nodes.set(id, node)
    depth = Math.max(depth, generation)
    if (expanded) {
      const children = relatives.map((p) => visit(p.id, generation + 1, path + "/" + p.id))
      node.y = (children[0].y + children[children.length - 1].y) / 2
      for (const child of children) links.push({ from: node, to: child })
    } else {
      node.y = margin + CARD.height / 2 + leaves++ * row
    }
    trail.delete(id)
    return node
  }

  const first = visit(root, 0, root)
  const layout: TreeLayout = {
    nodes,
    width: 2 * margin + depth * column + CARD.width + 32,
    height: 2 * margin + (leaves - 1) * row + CARD.height,
    opening: { x: margin, y: first.y, edge: "left" },
    marriages: [],
    descents: [],
  }
  return { layout, branches, links }
}
