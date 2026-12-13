"use client"

import type { CanvasEngine } from "./canvas-engine"
import { relationTo } from "./kinship"
import { PersonTile } from "./person-tile"
import type { Relations } from "./relations"
import { TreeLinks } from "./tree-links"
import type { TreeLayout } from "./types"
import { useCanvasEngine } from "./use-canvas-engine"

type Props = {
  layout: TreeLayout
  relations: Relations
  /** Whose point of view the captions speak from (null: everyone). */
  me: string | null
  line: Set<string> | null
  focus: string | null
  /** The other view is showing: fade out and ignore input. */
  hidden: boolean
  /** The viewer or a memory is open on top. */
  covered: boolean
  onOpen: (id: string) => void
  onReroot: (id: string) => void
  onBackgroundTap: () => void
  onReady: (engine: CanvasEngine | null) => void
}

/** The tree view: a draggable, zoomable canvas of portraits and the lines between them. */
export function FamilyTree({ layout, relations, me, line, focus, hidden, covered, onOpen, onReroot, onBackgroundTap, onReady }: Props) {
  const { stageRef, worldRef } = useCanvasEngine(layout, onBackgroundTap, onReady)
  return (
    <div ref={stageRef} className="ft-stage" role="group" aria-label="Family tree" inert={hidden || covered} data-hidden={hidden || undefined}>
      <div ref={worldRef} className="ft-world" style={{ width: layout.width, height: layout.height }}>
        <TreeLinks layout={layout} line={line} />
        {[...layout.nodes.values()].map((node) => (
          <PersonTile
            key={node.id}
            person={relations.get(node.id)}
            node={node}
            relation={me ? relationTo(relations, me, node.id) : null}
            off={line ? !line.has(node.id) : false}
            current={node.id === focus}
            onOpen={onOpen}
            onReroot={onReroot}
          />
        ))}
      </div>
    </div>
  )
}
