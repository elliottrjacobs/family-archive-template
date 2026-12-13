"use client"

/* eslint-disable @next/next/no-img-element -- the flight animates the <img> itself */
import { useLayoutEffect, useRef, type CSSProperties, type RefObject } from "react"

import { portrait, portraitThumb, PORTRAIT_ASPECT } from "./data"
import { fitRect } from "./geometry"
import type { Person, Point, PortraitSource } from "./types"
import { playGhost, playOpen, playSwitch, type FlightElements } from "./viewer-flight"

type Props = {
  person: Person
  /** null when opened from the canvas; the direction the relative came from when jumped to. */
  arrival: Point | null
  sourceRef: RefObject<PortraitSource | null>
  elementsRef: RefObject<FlightElements | null>
}

/** One person's portrait in the viewer: plays its entrance on mount. Keyed by person. */
export function ViewerMedia({ person, arrival, sourceRef, elementsRef }: Props) {
  const mediaRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  useLayoutEffect(() => {
    const media = mediaRef.current
    const frame = frameRef.current
    const img = imgRef.current
    if (!media || !frame || !img) return
    const elements = { frame, img }
    const engine = sourceRef.current
    elementsRef.current = elements
    if (arrival) playSwitch(elements, arrival)
    else {
      // The stage is this element's parent (a parent's ref isn't attached yet when this effect first runs).
      const source = engine?.rectOf(person.id) ?? null
      playOpen(elements, fitRect((media.parentElement ?? media).getBoundingClientRect(), PORTRAIT_ASPECT), source)
    }
    engine?.lift(person.id)
    return () => {
      if (elementsRef.current === elements) elementsRef.current = null
    }
  }, [arrival, elementsRef, sourceRef, person.id])

  return (
    <div ref={mediaRef} className="xv-media" style={{ "--ar": PORTRAIT_ASPECT } as CSSProperties}>
      <div ref={frameRef} className="xv-frame">
        <img ref={imgRef} className="xv-img" src={portrait(person.id)} alt={`Portrait of ${person.name}`} draggable={false} style={{ backgroundImage: `url(${portraitThumb(person.id)})` }} />
      </div>
    </div>
  )
}

/** The outgoing portrait while jumping to a relative: a short fade, then it removes itself. */
export function ViewerGhost({ person, onDone }: { person: Person; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!ref.current) return
    let live = true
    playGhost(ref.current).then(
      () => live && onDone(),
      () => {},
    )
    return () => {
      live = false
    }
  }, [onDone])
  return (
    <div ref={ref} className="xv-media xv-ghost" style={{ "--ar": PORTRAIT_ASPECT } as CSSProperties}>
      <div className="xv-frame">
        <img className="xv-img" src={portrait(person.id)} alt="" draggable={false} />
      </div>
    </div>
  )
}
