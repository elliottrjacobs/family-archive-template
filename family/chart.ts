import { TREE } from "./data"
import type { DescentLink, MarriageLink, Node, Opening, TreeLayout } from "./types"

/**
 * The shared drawing kit for both tree layouts: rows by generation, tiles,
 * marriage lines and rounded descent lines. Pure: no React, no DOM.
 */

export type ChartOptions = typeof TREE
export type Chart = ReturnType<typeof createChart>

export function createChart(o: ChartOptions) {
  const nodes = new Map<string, Node>()
  const marriages: MarriageLink[] = []
  const descents: DescentLink[] = []
  const tileHeight = o.tile * 1.25
  const rowPitch = tileHeight + o.caption + o.rowGap
  const rowY = (generation: number) => generation * rowPitch
  const middle = (generation: number) => rowY(generation) + tileHeight / 2

  return {
    o,
    nodes,
    marriages,
    /** The width of a person and their partners side by side. */
    coupleWidth: (partners: number) => o.tile * (1 + partners) + o.coupleGap * partners,
    put(id: string, x: number, generation: number) {
      nodes.set(id, { id, x, y: rowY(generation), generation })
    },
    /** A marriage line from the right edge of the tile at `x` across the gap to the partner. */
    marry(a: string, b: string, x: number, generation: number) {
      const from = x + o.tile
      marriages.push({ a, b, d: `M${from} ${middle(generation)}H${from + o.coupleGap}` })
    },
    /**
     * A line from the parents down into a child one row below: from the middle of
     * their marriage line (or under a single parent's caption) to the child's tile.
     */
    descend(parents: string[], child: string, fromX: number, generation: number, toX: number) {
      const fromY = parents.length > 1 ? middle(generation) : rowY(generation) + tileHeight + o.caption
      const bus = rowY(generation) + tileHeight + o.caption + o.rowGap / 2
      descents.push({ parents, child, d: elbow(fromX, fromY, toX, bus, rowY(generation + 1), o.elbow) })
    },
    /** The bottom of a tile's caption on a row. */
    captionBottom: (generation: number) => rowY(generation) + tileHeight + o.caption,
    finish(width: number, opening: Opening): TreeLayout {
      const generations = Math.max(...[...nodes.values()].map((node) => node.generation)) + 1
      return { nodes, opening, marriages, descents, width, height: generations * rowPitch - o.rowGap }
    },
  }
}

/** Down from the parents, along the bus between the rows, and down into the child, with rounded corners. */
export function elbow(fromX: number, fromY: number, toX: number, busY: number, toY: number, radius: number) {
  const dx = toX - fromX
  if (Math.abs(dx) < 0.5) return `M${fromX} ${fromY}V${toY}`
  const r = Math.min(radius, Math.abs(dx) / 2, (toY - busY) / 2)
  const s = Math.sign(dx)
  return `M${fromX} ${fromY}V${busY - r}Q${fromX} ${busY} ${fromX + s * r} ${busY}H${toX - s * r}Q${toX} ${busY} ${toX} ${busY + r}V${toY}`
}
