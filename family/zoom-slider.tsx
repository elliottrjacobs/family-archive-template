"use client"

import type { CSSProperties, KeyboardEvent, PointerEvent } from "react"

import { sliderFraction, sliderScale } from "./camera"
import { CAMERA } from "./data"

type Props = { scale: number; min: number; onChange: (scale: number) => void; onStep: (factor: number) => void }

/** Zoom, on a log scale from the whole tree to 200%. Arrow keys step like the + and − keys. */
export function ZoomSlider({ scale, min, onChange, onStep }: Props) {
  const fraction = sliderFraction(scale, min)

  const fromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const inset = 10
    onChange(sliderScale((event.clientX - rect.left - inset) / (rect.width - inset * 2), min))
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const factor = { ArrowRight: CAMERA.buttonStep, ArrowUp: CAMERA.buttonStep, ArrowLeft: 1 / CAMERA.buttonStep, ArrowDown: 1 / CAMERA.buttonStep }[event.key]
    if (event.key === "Home") onChange(min)
    else if (event.key === "End") onChange(CAMERA.maxScale)
    else if (factor) onStep(factor)
    else return
    event.preventDefault()
  }

  return (
    <div className="flex items-center gap-1 px-2.5">
      <span className="bg-muted-foreground size-1.5 shrink-0 rounded-[2px]" aria-hidden="true" />
      <div
        role="slider"
        tabIndex={0}
        aria-label="Zoom"
        aria-valuemin={Math.round(min * 100)}
        aria-valuemax={CAMERA.maxScale * 100}
        aria-valuenow={Math.round(scale * 100)}
        aria-valuetext={`${Math.round(scale * 100)}%`}
        className="ft-slider"
        style={{ "--fill": fraction } as CSSProperties}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          fromPointer(event)
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) fromPointer(event)
        }}
      >
        <span className="ft-slider-track bg-muted">
          <span className="ft-slider-fill bg-foreground/40" />
        </span>
        <span className="ft-slider-thumb bg-foreground" />
      </div>
      <span className="bg-muted-foreground size-2.5 shrink-0 rounded-[3px]" aria-hidden="true" />
    </div>
  )
}
