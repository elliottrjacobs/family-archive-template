"use client"

import type { View } from "./types"
import { ViewAsPicker } from "./view-as-picker"
import { ViewSwitch } from "./view-switch"

type Props = {
  view: View
  me: string | null
  /** While a story plays, the point of view is everyone's. */
  lockedMe: boolean
  onView: (view: View) => void
  onMe: (id: string | null) => void
}

/** Top right: view switch, and whose point of view. Stories open from their links (?story=). */
export function ArchiveBar({ view, me, lockedMe, onView, onMe }: Props) {
  return (
    <div className="ft-pill gap-0.5">
      <ViewSwitch view={view} onChange={onView} />
      {!lockedMe && (
        <>
          <span className="bg-border mx-0.5 h-5 w-px" aria-hidden="true" />
          <ViewAsPicker me={me} onChange={onMe} />
        </>
      )}
    </div>
  )
}
