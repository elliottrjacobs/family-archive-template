"use client"

import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react"
import { useEffect, useLayoutEffect, useRef } from "react"

import { Button } from "@/components/ui/button"

import { memories } from "./data"
import { MemoryPaper } from "./memory-paper"
import type { Relations } from "./relations"

type Props = {
  id: string
  /** The memories to step through with the arrows (a person's, or a story's). */
  list: string[]
  relations: Relations
  onChange: (id: string) => void
  onClose: () => void
}

/** One memory, large, above everything: the print or paper, its caption, and arrows to the next. */
export function MemoryViewer({ id, list, relations, onChange, onClose }: Props) {
  const memory = memories.find((item) => item.id === id)
  const closeRef = useRef<HTMLButtonElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const at = list.indexOf(id)
  const previous = at > 0 ? list[at - 1] : null
  const next = at >= 0 && at < list.length - 1 ? list[at + 1] : null

  useEffect(() => closeRef.current?.focus({ preventScroll: true }), [])

  // Each memory opens at the top, not where the last one was left.
  useLayoutEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
  }, [id])

  // Capture phase, so Escape closes this and not the viewer underneath.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const go = event.key === "Escape" ? onClose : event.key === "ArrowLeft" && previous ? () => onChange(previous) : event.key === "ArrowRight" && next ? () => onChange(next) : null
      if (!go) return
      event.preventDefault()
      event.stopPropagation()
      go()
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [next, onChange, onClose, previous])

  if (!memory) return null
  const caption = memory.kind === "photo" ? memory.caption : memory.kind === "recipe" ? memory.note : null
  const names = memory.people.map((person) => relations.get(person).name)
  return (
    <div className="fm" role="dialog" aria-modal="true" aria-label={memory.title}>
      <div className="fm-scrim" onClick={onClose} />
      <div ref={bodyRef} className="fm-body" onClick={(event) => event.target === event.currentTarget && onClose()}>
        <div key={memory.id} className="fm-item">
          <MemoryPaper memory={memory} />
          <div className="fm-caption">
            <h2 className="text-base font-medium">{memory.title}</h2>
            <p className="text-muted-foreground text-sm">
              {memory.place}, {memory.year}
            </p>
            {caption && <p className="mt-2 text-sm text-pretty">{caption}</p>}
            <p className="text-muted-foreground mt-2 text-xs">With {names.join(", ")}</p>
          </div>
        </div>
      </div>
      <div className="fm-tools ft-pill" role="toolbar" aria-label="Memory">
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Previous memory" disabled={!previous} onClick={() => previous && onChange(previous)}>
          <ChevronLeftIcon />
        </Button>
        <span className="text-muted-foreground min-w-10 text-center text-xs tabular-nums">
          {at + 1} / {list.length}
        </span>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Next memory" disabled={!next} onClick={() => next && onChange(next)}>
          <ChevronRightIcon />
        </Button>
        <Button ref={closeRef} variant="secondary" size="icon" className="rounded-full" aria-label="Close memory" onClick={onClose}>
          <XIcon />
        </Button>
      </div>
    </div>
  )
}
