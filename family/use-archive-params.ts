"use client"

import { useMemo, useSyncExternalStore } from "react"

import type { View } from "./types"

/**
 * What's on screen lives in the URL, so links and the Back button work:
 * `?person=<id>` (the viewer), `?view=branches`, `?view=map`, and `?story=<id>&step=<n>`.
 */

const EVENT = "family-archive:params"

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange)
  window.addEventListener(EVENT, onChange)
  return () => {
    window.removeEventListener("popstate", onChange)
    window.removeEventListener(EVENT, onChange)
  }
}

const read = () => window.location.search

function write(changes: Record<string, string | null>, push = false) {
  const url = new URL(window.location.href)
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) url.searchParams.delete(key)
    else url.searchParams.set(key, value)
  }
  if (push) window.history.pushState({ ...window.history.state, familyPerson: true }, "", url)
  else window.history.replaceState(window.history.state, "", url)
  window.dispatchEvent(new Event(EVENT))
}

export type ArchiveParams = { person: string | null; view: View; story: string | null; step: number; updates: boolean }

export function useArchiveParams(initialSearch = "") {
  // Match the requested view during server rendering and hydration; map links
  // should not briefly paint the tree before the browser reads its own URL.
  const search = useSyncExternalStore(subscribe, read, () => initialSearch)
  const params = useMemo<ArchiveParams>(() => {
    const query = new URLSearchParams(search)
    const view = query.get("view")
    const step = Number(query.get("step"))
    return {
      person: query.get("person"),
      updates: query.get("updates") === "1",
      view: view === "map" || view === "branches" ? view : "tree",
      story: query.get("story"),
      step: Number.isInteger(step) && step > 0 ? step - 1 : 0,
    }
  }, [search])
  const actions = useMemo(
    () => ({
      /** Opening someone adds a history entry, so Back closes the viewer. */
      open: (id: string) => write({ person: id, updates: null }, true),
      showUpdates: (show: boolean) => write({ updates: show ? "1" : null }),
      /** Moving between relatives replaces the entry instead of stacking them. */
      step: (id: string) => write({ person: id }),
      close() {
        if (window.history.state?.familyPerson) window.history.back()
        else write({ person: null })
      },
      setView: (view: View) => write({ view: view === "tree" ? null : view }),
      /** Leaves the viewer straight into the other view ("Show on the map"). */
      leaveTo: (view: View) => write({ person: null, updates: null, view: view === "tree" ? null : view }),
      setStory: (story: string | null, step = 0) => write({ story, step: story ? String(step + 1) : null }),
    }),
    [],
  )
  return [params, actions] as const
}
