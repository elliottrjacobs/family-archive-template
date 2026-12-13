import { useCallback, useSyncExternalStore } from "react"

/**
 * Safe, namespaced localStorage.
 *
 * - Every access is wrapped in try/catch (private mode, quota, disabled storage).
 * - Keys are namespaced per prototype: `family-archive:<namespace>:<key>`.
 * - `usePersistentState` renders the fallback on the server and during
 *   hydration, then switches to the stored value on the client — loaded on
 *   mount, never during server render, no hydration mismatch.
 */

export function storageKey(namespace: string, key: string): string {
  return `family-archive:${namespace}:${key}`
}

export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    // Storage unavailable or full: state still works in memory for this session.
  }
}

type Entry = { loaded: boolean; value: unknown; listeners: Set<() => void> }

const entries = new Map<string, Entry>()
let listeningToOtherTabs = false

function getEntry(key: string): Entry {
  let entry = entries.get(key)
  if (!entry) {
    entry = { loaded: false, value: undefined, listeners: new Set() }
    entries.set(key, entry)
  }
  return entry
}

function load<T>(key: string, fallback: T, sanitize?: (raw: unknown) => T): T {
  const raw = readStorage(key)
  if (raw === null) return fallback
  try {
    const parsed: unknown = JSON.parse(raw)
    return sanitize ? sanitize(parsed) : (parsed as T)
  } catch {
    return fallback
  }
}

function notify(entry: Entry) {
  entry.listeners.forEach((listener) => listener())
}

function listenToOtherTabs() {
  if (listeningToOtherTabs) return
  listeningToOtherTabs = true
  window.addEventListener("storage", (event) => {
    const entry = event.key ? entries.get(event.key) : undefined
    if (!entry) return
    entry.loaded = false // re-read (and re-sanitize) on next snapshot
    notify(entry)
  })
}

/**
 * useState that persists to localStorage under `family-archive:<namespace>:<key>`.
 * `fallback` must be referentially stable (module constant or useMemo).
 * `sanitize` validates stored data, which may be stale after a schema change.
 */
export function usePersistentState<T>(
  namespace: string,
  key: string,
  fallback: T,
  sanitize?: (raw: unknown) => T
): [T, (next: T | ((prev: T) => T)) => void] {
  const fullKey = storageKey(namespace, key)

  const subscribe = useCallback(
    (onChange: () => void) => {
      listenToOtherTabs()
      const entry = getEntry(fullKey)
      entry.listeners.add(onChange)
      return () => {
        entry.listeners.delete(onChange)
      }
    },
    [fullKey]
  )

  const getSnapshot = useCallback((): T => {
    const entry = getEntry(fullKey)
    if (!entry.loaded) {
      entry.value = load(fullKey, fallback, sanitize)
      entry.loaded = true
    }
    return entry.value as T
  }, [fullKey, fallback, sanitize])

  const value = useSyncExternalStore(subscribe, getSnapshot, () => fallback)

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      const entry = getEntry(fullKey)
      const prev = (entry.loaded ? entry.value : load(fullKey, fallback, sanitize)) as T
      const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next
      entry.value = resolved
      entry.loaded = true
      writeStorage(fullKey, JSON.stringify(resolved))
      notify(entry)
    },
    [fullKey, fallback, sanitize]
  )

  return [value, setValue]
}
