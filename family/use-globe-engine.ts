"use client"

import { useTheme } from "next-themes"
import { useEffect, useRef, useState } from "react"

import { createGlobeEngine, type GlobeColors, type GlobeEngine } from "./globe-engine"
import { bindStageInput } from "./stage-input"

type Rgb = [number, number, number]

/** A CSS colour (any syntax the browser knows, e.g. oklch tokens) as 0–1 RGB, via a 1px canvas. */
function rgbOf(css: string, ctx: CanvasRenderingContext2D): Rgb {
  ctx.clearRect(0, 0, 1, 1)
  ctx.fillStyle = css
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}

/** The globe's colours, read from the design tokens on the stage. */
function readColors(el: HTMLElement): GlobeColors {
  const style = getComputedStyle(el)
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
  const token = (name: string) => rgbOf(style.getPropertyValue(name).trim() || "#888", ctx)
  const background = token("--background")
  const dark = background[0] + background[1] + background[2] < 1.5
  return {
    dark,
    base: dark ? token("--muted-foreground") : token("--muted"),
    glow: dark ? token("--muted") : token("--border"),
    marker: token("--foreground"),
    arc: token("--muted-foreground"),
  }
}

/** Creates the globe engine in the host element, binds input to the stage, and follows the theme. */
export function useGlobeEngine(onBackgroundTap: () => void, onReady: (engine: GlobeEngine | null) => void) {
  const stageRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<GlobeEngine | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const tapRef = useRef(onBackgroundTap)
  const readyRef = useRef(onReady)
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    tapRef.current = onBackgroundTap
    readyRef.current = onReady
  })

  useEffect(() => {
    const stage = stageRef.current
    const host = hostRef.current
    const overlay = overlayRef.current
    if (!stage || !host || !overlay) return
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let engine: GlobeEngine
    try {
      engine = createGlobeEngine(host, overlay, { reduced: () => motion.matches, colors: readColors(stage) })
    } catch {
      host.replaceChildren()
      // WebGL initialization is an external-system result, known only after mount.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUnavailable(true)
      return
    }
    engineRef.current = engine
    const unbind = bindStageInput(stage, engine, () => tapRef.current())
    readyRef.current(engine)
    return () => {
      unbind()
      engine.destroy()
      engineRef.current = null
      readyRef.current(null)
    }
  }, [])

  // The theme class lands on <html> after child effects run: read the tokens on the next frame.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (stageRef.current) engineRef.current?.recolor(readColors(stageRef.current))
    })
    return () => cancelAnimationFrame(frame)
  }, [resolvedTheme])

  return { stageRef, hostRef, overlayRef, engineRef, unavailable }
}
