/* eslint-disable @next/next/no-img-element -- tiles are scaled with the canvas; plain images stay sharp */
import type { CSSProperties } from "react"

import { portraitThumb, TREE } from "./data"
import { lifespan } from "./dates"
import type { Node, Person } from "./types"

type Props = {
  person: Person
  node: Node
  /** How they're related to whoever is viewing ("Grandmother"), when someone is. */
  relation: string | null
  /** Outside the highlighted line. */
  off: boolean
  current: boolean
  onOpen: (id: string) => void
  /** Draws the tree from this person, which brings the relatives counted by `node.hidden` into view. */
  onReroot: (id: string) => void
}

/** One portrait on the canvas, with the name and years under it. */
export function PersonTile({ person, node, relation, off, current, onOpen, onReroot }: Props) {
  const years = lifespan(person)
  const first = person.name.replace(/^(Mrs?|Ms|Dr)\.?\s+/, "").split(" ")[0]
  return (
    <>
    <button
      type="button"
      className="ft-tile"
      data-person={person.id}
      data-off={off || undefined}
      data-current={current || undefined}
      aria-label={[person.name, relation, years].filter(Boolean).join(", ")}
      style={{ left: node.x, top: node.y, width: TREE.tile, "--g": node.generation } as CSSProperties}
      onClick={() => onOpen(person.id)}
    >
      <span className="ft-img" style={{ height: TREE.tile * 1.25 }}>
        <img src={portraitThumb(person.id)} alt="" draggable={false} decoding="async" />
      </span>
      <span className="ft-caption">
        <span className="text-foreground">{person.name}</span>
        {relation && <span className="text-foreground/80">{relation}</span>}
        <span className="text-muted-foreground">{years}</span>
      </span>
    </button>
    {node.hidden ? (
      <button
        type="button"
        className="ft-more"
        data-off={off || undefined}
        title={`${node.hidden} more ${node.hidden === 1 ? "relative" : "relatives"}: see the family from ${first}`}
        aria-label={`${node.hidden} more ${node.hidden === 1 ? "relative" : "relatives"} of ${person.name}: see the family from ${first}`}
        style={{ left: node.x + TREE.tile - 10, top: node.y - 10, "--g": node.generation } as CSSProperties}
        onClick={() => onReroot(person.id)}
      >
        +{node.hidden}
      </button>
    ) : null}
    </>
  )
}
