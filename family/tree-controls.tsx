"use client"

import { MinusIcon, PlusIcon, ScanIcon } from "lucide-react"
import { useSyncExternalStore } from "react"

import { Button } from "@/components/ui/button"

import type { CanvasEngine } from "./canvas-engine"
import { CAMERA } from "./data"
import type { GlobeEngine } from "./globe-engine"
import { ThemeButton } from "./theme-button"
import { ZoomSlider } from "./zoom-slider"

const noop = () => () => {}

/** Under the top bar: the tree's zoom slider and Fit (reads the zoom from the engine), or the map's Home; light/dark beside either. */
export function TreeControls({ engine }: { engine: CanvasEngine | null }) {
  const scale = useSyncExternalStore(engine?.subscribe ?? noop, () => engine?.scale() ?? 1, () => 1)
  if (!engine) return null
  return (
    <div className="ft-controls">
      <div className="ft-pill ft-zoom">
        <ZoomSlider scale={scale} min={engine.minScale()} onChange={(next) => engine.zoomTo(next)} onStep={(factor) => engine.zoomBy(factor)} />
      </div>
      <div className="ft-pill">
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Fit the whole tree" onClick={() => engine.fit()}>
          <ScanIcon />
        </Button>
        <ThemeButton />
      </div>
    </div>
  )
}

export function GlobeControls({ engine }: { engine: GlobeEngine | null }) {
  if (!engine) return null
  return (
    <div className="ft-controls">
      <div className="ft-pill">
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Zoom out on globe" title="Zoom out (−)" onClick={() => engine.zoomBy(1 / CAMERA.buttonStep)}><MinusIcon /></Button>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Zoom in on globe" title="Zoom in (+)" onClick={() => engine.zoomBy(CAMERA.buttonStep)}><PlusIcon /></Button>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Show the whole world" onClick={() => engine.home()}>
          <ScanIcon />
        </Button>
        <ThemeButton />
      </div>
    </div>
  )
}

export const ZOOM_KEYS: Record<string, number> = { "+": CAMERA.buttonStep, "=": CAMERA.buttonStep, "-": 1 / CAMERA.buttonStep, _: 1 / CAMERA.buttonStep }
