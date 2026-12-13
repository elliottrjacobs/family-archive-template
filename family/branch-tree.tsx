"use client"

import { MinusIcon, PlusIcon } from "lucide-react"
import { useMemo, useRef, useState, type CSSProperties } from "react"

import { Button } from "@/components/ui/button"
import { CARD, layoutBranches, type Direction } from "./branch-layout"
import type { CanvasEngine } from "./canvas-engine"
import { lifespan } from "./dates"
import type { Relations } from "./relations"
import type { Camera } from "./types"
import { useCanvasEngine } from "./use-canvas-engine"

type Props = {
  root: string
  relations: Relations
  focus: string | null
  covered: boolean
  onOpen: (id: string) => void
  onBackgroundTap: () => void
  onReady: (engine: CanvasEngine | null) => void
}

const tones = ["indigo", "blue", "teal", "mint"]
const tone = (generation: number) => tones[Math.min(generation, tones.length - 1)]

export function BranchTree({ root, relations, focus, covered, onOpen, onBackgroundTap, onReady }: Props) {
  const [direction, setDirection] = useState<Direction>(() => relations.get(root).parents.length ? "ancestors" : "descendants")
  const [folds, setFolds] = useState(new Map<string, boolean>())
  const { layout, branches, links } = useMemo(() => layoutBranches(relations, root, direction, folds), [relations, root, direction, folds])
  const anchor = useRef<{ path: string; y: number; camera: Camera } | null>(null)
  const { stageRef, worldRef, engineRef } = useCanvasEngine(layout, onBackgroundTap, (engine) => {
    if (engine && anchor.current) {
      const { path, y, camera } = anchor.current
      const moved = branches.find((b) => b.path === path)
      if (moved) engine.restore({ ...camera, y: camera.y + moved.y - y })
      anchor.current = null
    } else if (engine && focus && focus !== root) {
      engine.centerOn(focus, false)
    }
    onReady(engine)
  })

  return (
    <>
      <div ref={stageRef} className="ft-stage" role="group" aria-label="Family branches" inert={covered}>
        <div ref={worldRef} className="ft-world" style={{ width: layout.width, height: layout.height }}>
          <svg className="ft-links" width={layout.width} height={layout.height} fill="none" aria-hidden="true">
            {links.map(({ from, to }) => {
              const start = from.x + CARD.width / 2
              const end = to.x - CARD.width / 2
              const mid = (start + end) / 2
              return (
                <path key={to.path} data-tone={tone(to.generation)} className="fb-link"
                  d={`M${start},${from.y} C${mid + 12},${from.y} ${mid - 12},${to.y} ${end},${to.y}`} />
              )
            })}
          </svg>
          {branches.map((branch) => {
            const { id, path, x, y, generation, expanded, expandable } = branch
            const person = relations.get(id)
            const years = lifespan(person)
            const style: CSSProperties = { left: x - CARD.width / 2, top: y - CARD.height / 2, ...CARD }
            const FoldIcon = expanded ? MinusIcon : PlusIcon
            return (
              <div key={path} className="fb-node" style={style} data-tone={tone(generation)}>
                <button type="button" className="fb-person" data-person={id} data-current={focus === id || undefined}
                  title={person.name} onClick={() => onOpen(id)}
                  onFocus={(event) => { if (event.target.matches(":focus-visible")) engineRef.current?.centerOn(id) }}>
                  <span className="line-clamp-2">{person.name}</span>
                  {years && <span className="fb-years">{years}</span>}
                </button>
                {expandable && (
                  <button type="button" className="fb-fold" aria-expanded={expanded}
                    aria-label={`${expanded ? "Collapse" : "Expand"} ${direction} of ${person.name}`}
                    onClick={() => {
                      const camera = engineRef.current?.snapshot()
                      if (camera) anchor.current = { path, y, camera }
                      setFolds(new Map(folds).set(path, !expanded))
                    }}>
                    <FoldIcon aria-hidden="true" size={14} />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>
      {branches.length === 1 && !branches[0].expandable && (
        <p role="status" className="fb-empty text-muted-foreground text-center text-sm">
          No {direction === "ancestors" ? "parents" : "children"} recorded for {relations.get(root).name}.
        </p>
      )}
      <div className="ft-pill fb-direction" role="group" aria-label="Branch direction" inert={covered}>
        {(["ancestors", "descendants"] as const).map((option) => (
          <Button key={option} variant={direction === option ? "secondary" : "ghost"} className="rounded-full"
            aria-pressed={direction === option}
            onClick={() => {
              if (direction === option) return
              setDirection(option)
              setFolds(new Map())
              onBackgroundTap()
            }}>
            {option === "ancestors" ? "Ancestors" : "Descendants"}
          </Button>
        ))}
      </div>
    </>
  )
}
