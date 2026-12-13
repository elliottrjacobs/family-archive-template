"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type RefObject } from "react"
import { toast } from "sonner"

import { hasPortrait, memories, PORTRAIT_ASPECT, portraitThumb } from "./data"
import { arrivalFrom, fitRect } from "./geometry"
import { memoriesOf } from "./journeys"
import type { Relations } from "./relations"
import type { Point, PortraitSource, View } from "./types"
import { playClose, type FlightElements } from "./viewer-flight"
import { ViewerInfo } from "./viewer-info"
import { ViewerGhost, ViewerMedia } from "./viewer-media"
import { ViewerTools } from "./viewer-tools"

type Props = {
  /** The person the URL asks for; null means closed. */
  personId: string | null
  relations: Relations
  /** Which view it opened from, and that view's portraits. */
  view: View
  sourceRef: RefObject<PortraitSource | null>
  /** Where a person sits in the current view, so a relative arrives from their side. */
  pointOf: (id: string) => Point | null
  /** How they're related to whoever is viewing, if anyone is. */
  relationOf: (id: string) => string | null
  /** A memory is open on top: the viewer stays still underneath. */
  covered: boolean
  onClose: () => void
  onStep: (id: string) => void
  onOpenMemory: (id: string, list: string[]) => void
  onSwitchView: (id: string) => void
}

const ARROWS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" } as const

/**
 * The viewer follows `personId` but keeps its own `shown` person, so it can
 * stay mounted while the portrait flies back to its tile after the URL clears.
 */
export function Viewer({ personId, relations, view, sourceRef, pointOf, relationOf, covered, onClose, onStep, onOpenMemory, onSwitchView }: Props) {
  const [shown, setShown] = useState<string | null>(null)
  const [ghost, setGhost] = useState<string | null>(null)
  const [arrival, setArrival] = useState<Point | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const elementsRef = useRef<FlightElements | null>(null)

  if (personId && personId !== shown) {
    setArrival(shown ? arrivalFrom(pointOf(shown), pointOf(personId)) : null)
    setGhost(shown)
    setShown(personId)
  }

  const isOpen = shown !== null
  const closing = isOpen && personId === null
  const clearGhost = useCallback(() => setGhost(null), [])

  useEffect(() => {
    if (isOpen) closeRef.current?.focus({ preventScroll: true })
  }, [isOpen])

  // Each person opens at the top of their page, not where the last one was left.
  useLayoutEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
  }, [shown])

  useEffect(() => {
    if (!shown || closing || covered) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
      else if (event.key in ARROWS) {
        const next = relations.neighbour(shown, ARROWS[event.key as keyof typeof ARROWS])
        if (next) onStep(next)
      } else return
      event.preventDefault()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [closing, covered, onClose, onStep, relations, shown])

  // Closing: finish the camera's glide, fly back to the portrait if it is on screen, then hand it and focus back.
  useEffect(() => {
    if (!closing || !shown) return
    const engine = sourceRef.current
    const elements = elementsRef.current
    const stage = stageRef.current
    let live = true
    engine?.settle()
    const flight =
      elements && stage ? playClose(elements, fitRect(stage.getBoundingClientRect(), PORTRAIT_ASPECT), engine?.rectOf(shown) ?? null) : Promise.resolve()
    const finish = () => {
      if (!live) return
      engine?.lift(null)
      engine?.focus(shown)
      setShown(null)
      setGhost(null)
    }
    flight.then(finish, finish)
    return () => {
      live = false
      // Reopened mid-close: drop the return flight so the portrait is back in place.
      elements?.frame.getAnimations().forEach((animation) => animation.cancel())
    }
  }, [closing, sourceRef, shown])

  if (!shown) return null
  const person = relations.get(shown)
  const ghostPerson = ghost ? relations.get(ghost) : null
  const copyLink = () => {
    navigator.clipboard?.writeText(window.location.href).then(
      () => toast("Link copied"),
      () => toast("Couldn't copy the link"),
    )
  }
  const closeOnBackdrop = (event: MouseEvent) => {
    if (event.target === event.currentTarget) onClose()
  }

  return (
    <div
      className="xv"
      role="dialog"
      aria-modal="true"
      aria-label={person.name}
      inert={covered}
      data-state={closing ? "closing" : "open"}
      data-placeholder={hasPortrait(person.id) ? undefined : ""}
      style={{ "--xv-image": `url(${portraitThumb(person.id)})` } as CSSProperties}
    >
      <div className="xv-scrim" />
      <div key={person.id} className="xv-ambient" />
      <div className="xv-shade" />
      <div ref={bodyRef} className="xv-body" onClick={closeOnBackdrop}>
        <div ref={stageRef} className="xv-stage" onClick={closeOnBackdrop}>
          {ghostPerson && <ViewerGhost key={ghostPerson.id} person={ghostPerson} onDone={clearGhost} />}
          <ViewerMedia key={person.id} person={person} arrival={arrival} sourceRef={sourceRef} elementsRef={elementsRef} />
        </div>
        <ViewerInfo
          key={person.id}
          person={person}
          relations={relations}
          relation={relationOf(person.id)}
          memories={memoriesOf(person.id, memories)}
          switched={arrival !== null}
          onPick={onStep}
          onOpenMemory={onOpenMemory}
        />
      </div>
      <ViewerTools view={view} onCopyLink={copyLink} onSwitchView={() => onSwitchView(person.id)} onClose={onClose} closeRef={closeRef} />
    </div>
  )
}
