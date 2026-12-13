"use client"

import { useEffect, useRef, type RefObject } from "react"

import type { CanvasEngine } from "./canvas-engine"
import { placeAt, places, portraitThumb } from "./data"
import type { GlobeEngine } from "./globe-engine"
import { stopsOf } from "./journeys"
import type { Relations } from "./relations"
import type { PortraitSource, TreeLayout, View } from "./types"
import { dotAt, flyPortraits, type Flight } from "./view-flight"

type Options = {
  view: View
  /** Who the camera should follow: the story's person, the open person, or the one picked out. */
  focus: string | null
  /** Bumps when the camera should move to `focus` again (a new story step). */
  cue: string
  layout: TreeLayout
  relations: Relations
  tree: CanvasEngine | null
  branches: CanvasEngine | null
  globe: GlobeEngine | null
  layerRef: RefObject<HTMLDivElement | null>
  sourceRef: RefObject<PortraitSource | null>
}

/**
 * Keeps the cameras on the person in focus, points the viewer at the view on
 * screen, and when the view changes flies the portraits between the tree's
 * tiles and their birthplaces on the globe.
 */
export function useViewMotion({ view, focus, cue, layout, relations, tree, branches, globe, layerRef, sourceRef }: Options) {
  const shown = useRef(view)
  const cued = useRef(cue)

  useEffect(() => {
    sourceRef.current = view === "map" ? globe : view === "branches" ? branches : tree
  }, [branches, globe, sourceRef, tree, view])

  useEffect(() => {
    const from = shown.current
    const switched = from !== view
    const moved = cued.current !== cue
    shown.current = view
    cued.current = cue
    if (!tree || !globe || view === "branches") return
    const journey = (id: string) => stopsOf(relations.get(id), places).map((stop) => stop.at)

    // Aim the camera: at once when the view has just changed (so the portraits fly to the right places).
    if (focus && (switched || moved)) {
      if (view === "map") globe.frame(journey(focus), !switched)
      else tree.centerOn(focus, !switched)
    }
    if (from === "branches" || !switched || !layerRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    tree.settle()
    globe.settle()
    const flights: Flight[] = []
    for (const id of layout.nodes.keys()) {
      const tile = tree.rectOf(id)
      const at = placeAt(relations.get(id).born.place)
      const point = at ? globe.pointAt(at) : null
      if (!tile || !point) continue
      const dot = dotAt(point)
      flights.push(view === "map" ? { src: portraitThumb(id), from: tile, to: dot } : { src: portraitThumb(id), from: dot, to: tile })
    }
    void flyPortraits(layerRef.current, flights.slice(0, 48), view === "map")
  }, [cue, focus, globe, layerRef, layout, relations, tree, view])
}
