"use client"

/* eslint-disable @next/next/no-img-element -- small fixed thumbnail */
import { ChevronLeftIcon, ChevronRightIcon, FileTextIcon, LinkIcon, XIcon } from "lucide-react"
import { useEffect } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

import { memories, memoryThumb } from "./data"
import type { Story } from "./types"

type Props = {
  story: Story
  step: number
  /** The viewer or a memory is open on top: arrow keys belong to them. */
  covered: boolean
  onStep: (step: number) => void
  onOpenMemory: (id: string, list: string[]) => void
  onClose: () => void
}

/** Bottom center while a story plays: the words for this step, its memory, and the way through. */
export function StoryPlayer({ story, step, covered, onStep, onOpenMemory, onClose }: Props) {
  const current = story.steps[step]
  const memory = current.memory ? memories.find((item) => item.id === current.memory) : undefined
  const last = step === story.steps.length - 1
  const storyMemories = story.steps.flatMap((s) => (s.memory ? [s.memory] : [])).filter((id, i, all) => all.indexOf(id) === i)

  useEffect(() => {
    if (covered) return
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest("input, textarea, [role=slider]")) return
      if (event.key === "ArrowRight" && !last) onStep(step + 1)
      else if (event.key === "ArrowLeft" && step > 0) onStep(step - 1)
      else if (event.key === "Escape") onClose()
      else return
      event.preventDefault()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [covered, last, onClose, onStep, step])

  const copyLink = () => {
    navigator.clipboard?.writeText(window.location.href).then(
      () => toast("Link copied"),
      () => toast("Couldn't copy the link"),
    )
  }

  return (
    <section className="ft-story" aria-label={story.title} inert={covered}>
      <header className="flex items-center gap-2 pl-4">
        <h2 className="text-muted-foreground min-w-0 flex-1 truncate text-sm">{story.title}</h2>
        <span className="text-muted-foreground text-xs tabular-nums">
          {step + 1} / {story.steps.length}
        </span>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Copy a link to this story" onClick={copyLink}>
          <LinkIcon />
        </Button>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="End the story" onClick={onClose}>
          <XIcon />
        </Button>
      </header>
      <div key={step} className="ft-story-step">
        <p className="px-4 text-base text-pretty">{current.text}</p>
        {memory && (
          <button type="button" className="ft-story-memory" onClick={() => onOpenMemory(memory.id, storyMemories)}>
            {memory.kind === "photo" ? <img src={memoryThumb(memory.id)} alt="" /> : <span className="ft-story-paper"><FileTextIcon /></span>}
            <span className="min-w-0">
              <span className="block truncate text-sm">{memory.title}</span>
              <span className="text-muted-foreground block text-xs capitalize">
                {memory.kind}, {memory.year}
              </span>
            </span>
          </button>
        )}
      </div>
      <footer className="flex items-center justify-between gap-2 p-2 pt-0">
        <Button variant="ghost" className="rounded-full" disabled={step === 0} onClick={() => onStep(step - 1)}>
          <ChevronLeftIcon />
          Back
        </Button>
        {last ? (
          <Button variant="secondary" className="rounded-full" onClick={onClose}>
            Finish
          </Button>
        ) : (
          <Button className="rounded-full" onClick={() => onStep(step + 1)}>
            Next
            <ChevronRightIcon />
          </Button>
        )}
      </footer>
    </section>
  )
}
