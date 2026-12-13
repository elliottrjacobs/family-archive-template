"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react"

import { usePersistentState } from "@/lib/storage"

import { ArchiveBar } from "./archive-bar"
import { BranchTree } from "./branch-tree"
import type { CanvasEngine } from "./canvas-engine"
import { BEZIER, placeAt, places, POV_TREE, setArchive, SLUG, SPRING_MS, SPRING_SAMPLES, stories, TREE } from "./data"
import { bezierCss, linearCss } from "./easing"
import { FamilyTree } from "./family-tree"
import type { GlobeEngine } from "./globe-engine"
import { GlobeView } from "./globe-view"
import { stopsOf } from "./journeys"
import { relationTo } from "./kinship"
import { LineagePill } from "./lineage-pill"
import { MemoryViewer } from "./memory-viewer"
import { layoutHourglass } from "./hourglass-layout"
import { relationsOf } from "./relations"
import { RecentFinds, type Discoveries } from "./recent-finds"
import { StoryPlayer } from "./story-player"
import { GlobeControls, TreeControls, ZOOM_KEYS } from "./tree-controls"
import type { ArchiveData, PortraitSource, View } from "./types"
import { useArchiveParams } from "./use-archive-params"
import { useViewMotion } from "./use-view-motion"
import { Viewer } from "./viewer"
import "./family-archive.css"
import "./globe.css"
import "./memories.css"

/** The shared curves, handed to CSS once so styles and scripts use the same numbers. */
const CURVES = {
  "--glide": bezierCss(BEZIER.glide),
  "--close": bezierCss(BEZIER.close),
  "--ambient": bezierCss(BEZIER.ambient),
  "--spring": linearCss(SPRING_SAMPLES),
  "--spring-t": `${SPRING_MS}ms`,
} as CSSProperties

/** The family archive: the tree and the map, the viewer, memories, stories and whose point of view it is. */
export function FamilyArchive({ data, initialSearch, collection = "all", discoveries }: { data: ArchiveData; initialSearch: string; collection?: string; discoveries?: Discoveries }) {
  // The data comes from the server with the page (never a public file); modules read it from data.ts.
  setArchive(data)
  const relations = useMemo(() => relationsOf(data.family), [data])
  // Everyone: the family seen from the archive's home person, without kinship captions.
  const everyone = useMemo(() => layoutHourglass(relations, data.family.root, TREE), [data, relations])
  const keepKnown = useCallback((value: unknown) => (typeof value === "string" && relations.has(value) ? value : ""), [relations])
  const [params, nav] = useArchiveParams(initialSearch)
  const [savedMe, setMe] = usePersistentState<string>(collection === "all" ? SLUG : `${SLUG}:${collection}`, "me", "", keepKnown)
  const story = stories.find((item) => item.id === params.story) ?? null
  const step = story ? Math.min(params.step, story.steps.length - 1) : 0
  const storyStep = story?.steps[step] ?? null
  // A story is told from everyone's point of view, so every person it visits is on the tree.
  const me = story ? null : savedMe || null
  const layout = useMemo(() => (me ? layoutHourglass(relations, me, POV_TREE) : everyone), [everyone, me, relations])
  const view: View = storyStep?.view ?? params.view
  const open = params.person && relations.has(params.person) ? params.person : null

  const [selected, setSelected] = useState<string | null>(null)
  const [memory, setMemory] = useState<{ id: string; list: string[] } | null>(null)
  const [tree, setTree] = useState<CanvasEngine | null>(null)
  const [branches, setBranches] = useState<CanvasEngine | null>(null)
  const [globe, setGlobe] = useState<GlobeEngine | null>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const sourceRef = useRef<PortraitSource | null>(null)
  const pendingCenter = useRef<string | null>(null)

  const chart = view === "branches" ? branches : tree
  const focus = open ?? storyStep?.person ?? selected
  const line = useMemo(() => (focus && view === "tree" ? relations.lineage(focus) : null), [focus, relations, view])
  useViewMotion({ view, focus, cue: story ? `${story.id}:${step}` : "", layout, relations, tree, branches, globe, layerRef, sourceRef })

  const journey = (id: string) => stopsOf(relations.get(id), places).map((stop) => stop.at)
  const clear = useCallback(() => setSelected(null), [])
  const onTreeReady = useCallback((engine: CanvasEngine | null) => {
    const linked = pendingCenter.current ?? new URLSearchParams(window.location.search).get("person")
    if (engine && linked && relations.has(linked)) engine.centerOn(linked, false)
    if (engine) pendingCenter.current = null
    setTree(engine)
  }, [relations])
  const onGlobeReady = useCallback((engine: GlobeEngine | null) => {
    const linked = new URLSearchParams(window.location.search).get("person")
    if (engine && linked && relations.has(linked)) engine.frame(stopsOf(relations.get(linked), places).map((stop) => stop.at), false)
    setGlobe(engine)
  }, [relations])

  const openPerson = (id: string) => {
    setSelected(id)
    nav.open(id)
  }
  const stepTo = (id: string) => {
    setSelected(id)
    if (view !== "map") chart?.centerOn(id)
    else globe?.frame(journey(id))
    nav.step(id)
  }
  const close = () => {
    if (open) setSelected(open)
    nav.close()
  }
  const select = (id: string | null) => {
    setSelected(id)
    if (id) globe?.frame(journey(id))
  }
  /** From the viewer: the same person in the other view. The portrait fades rather than flying to a view that's leaving. */
  const showIn = (id: string) => {
    sourceRef.current = null
    setSelected(id)
    if (story) nav.setStory(null)
    nav.leaveTo(view === "map" ? "tree" : "map")
  }
  const switchView = (next: View) => {
    if (story) nav.setStory(null)
    nav.setView(next)
  }

  // Shortcuts on the canvas and globe: + and − zoom, 0 fits, Escape lets go of the person picked out.
  useEffect(() => {
    if (open || memory) return
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || (event.target as HTMLElement).closest("input, textarea, select, [contenteditable], [role=slider], [role=dialog]")) return
      const engine = view === "map" ? globe : chart
      if (ZOOM_KEYS[event.key]) engine?.zoomBy(ZOOM_KEYS[event.key])
      else if (event.key === "0" && view !== "map") chart?.fit()
      else if (event.key === "0") globe?.home()
      else if (event.key === "Escape" && !story) setSelected(null)
      else return
      event.preventDefault()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [chart, globe, memory, open, story, view])

  const covered = open !== null || memory !== null
  const picked = !story && !open && selected ? relations.get(selected) : null
  const pointOf = (id: string) => {
    if (view !== "map") return chart?.pointOf(id) ?? null
    const place = placeAt(relations.get(id).born.place)
    return globe && place ? globe.pointAt(place) : null
  }
  const changeViewpoint = (id: string | null) => {
    if (view === "map") select(id)
    else {
      clear()
      setMe(id ?? "")
    }
  }
  const findPerson = (id: string, onChart: boolean) => {
    setSelected(id)
    if (onChart) {
      nav.leaveTo("tree")
      if (layout.nodes.has(id)) tree?.centerOn(id, false)
      else {
        pendingCenter.current = id
        setMe(id)
      }
    } else {
      if (view !== "map") chart?.centerOn(id, false)
      else globe?.frame(journey(id))
      nav.open(id)
    }
  }
  return (
    <div className="ft-root" style={CURVES} data-view={view}>
      <FamilyTree
        key={me ?? "everyone"}
        layout={layout}
        relations={relations}
        me={me}
        line={line}
        focus={focus}
        hidden={view !== "tree"}
        covered={covered}
        onOpen={openPerson}
        onReroot={(id) => setMe(id)}
        onBackgroundTap={clear}
        onReady={onTreeReady}
      />
      {view === "branches" && (
        <BranchTree
          key={`branches:${me ?? "everyone"}`}
          root={me ?? data.family.root}
          relations={relations}
          focus={focus}
          covered={covered}
          onOpen={openPerson}
          onBackgroundTap={clear}
          onReady={setBranches}
        />
      )}
      <GlobeView relations={relations} selected={view === "map" ? focus : null} hidden={view !== "map"} covered={covered} onSelect={select} onOpen={openPerson} onReady={onGlobeReady} />
      <div ref={layerRef} className="fv-layer" aria-hidden="true" />
      {discoveries && !story && (
        <RecentFinds
          discoveries={discoveries}
          relations={relations}
          root={data.family.root}
          open={params.updates && !covered}
          covered={covered}
          onChange={nav.showUpdates}
          onPick={findPerson}
        />
      )}
      <div className="ft-top" inert={covered}>
        <ArchiveBar view={view} me={story ? null : view === "map" ? focus : me} lockedMe={story !== null} onView={switchView} onMe={changeViewpoint} />
        {view !== "map" ? <TreeControls engine={chart} /> : <GlobeControls engine={globe} />}
      </div>
      {story && storyStep && (
        <StoryPlayer
          story={story}
          step={step}
          covered={covered}
          onStep={(next) => nav.setStory(story.id, next)}
          onOpenMemory={(id, list) => setMemory({ id, list })}
          onClose={() => nav.setStory(null)}
        />
      )}
      {picked && !covered && view === "tree" && (
        <LineagePill
          key={`${view}:${picked.id}`}
          prefix={view === "tree" ? "Line of" : "Journey of"}
          name={picked.name}
          label={view === "tree" ? "Show the whole family" : "Show everyone"}
          onClear={clear}
        />
      )}
      <Viewer
        personId={open}
        relations={relations}
        view={view}
        sourceRef={sourceRef}
        pointOf={pointOf}
        relationOf={(id) => (me ? relationTo(relations, me, id) : null)}
        covered={memory !== null}
        onClose={close}
        onStep={stepTo}
        onOpenMemory={(id, list) => setMemory({ id, list })}
        onSwitchView={showIn}
      />
      {memory && <MemoryViewer id={memory.id} list={memory.list} relations={relations} onChange={(id) => setMemory({ ...memory, id })} onClose={() => setMemory(null)} />}
    </div>
  )
}
