"use client"

import { useEffect, useRef } from "react"

import { createCanvasEngine, type CanvasEngine } from "./canvas-engine"
import { bindStageInput } from "./stage-input"
import type { TreeLayout } from "./types"

/** Creates the camera engine for the stage and world elements, and binds pointer input to it. */
export function useCanvasEngine(layout: TreeLayout, onBackgroundTap: () => void, onReady: (engine: CanvasEngine | null) => void) {
  const stageRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<CanvasEngine | null>(null)
  const tapRef = useRef(onBackgroundTap)
  const readyRef = useRef(onReady)

  useEffect(() => {
    tapRef.current = onBackgroundTap
    readyRef.current = onReady
  })

  useEffect(() => {
    const stage = stageRef.current
    const world = worldRef.current
    if (!stage || !world) return
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const engine = createCanvasEngine(stage, world, { layout, reduced: () => motion.matches })
    engineRef.current = engine
    const unbind = bindStageInput(stage, engine, () => tapRef.current())
    readyRef.current(engine)
    return () => {
      unbind()
      engine.destroy()
      engineRef.current = null
      readyRef.current(null)
    }
  }, [layout])

  return { stageRef, worldRef, engineRef }
}
