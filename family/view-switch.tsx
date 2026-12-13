"use client"

import { GlobeIcon, ListTreeIcon, NetworkIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

import type { View } from "./types"

type Props = { view: View; onChange: (view: View) => void }

const VIEWS = [
  { view: "tree" as const, label: "Tree", icon: <NetworkIcon /> },
  { view: "branches" as const, label: "Branches", icon: <ListTreeIcon /> },
  { view: "map" as const, label: "Map", icon: <GlobeIcon /> },
]

/** The two tree layouts and the globe. */
export function ViewSwitch({ view, onChange }: Props) {
  return (
    <div className="flex gap-0.5" role="group" aria-label="View">
      {VIEWS.map((item) => (
        <Button
          key={item.view}
          title={item.label}
          variant={item.view === view ? "secondary" : "ghost"}
          size="icon"
          aria-pressed={item.view === view}
          className="gap-1.5 rounded-full sm:w-auto sm:px-3"
          onClick={() => onChange(item.view)}
        >
          {item.icon}
          <span className="sr-only sm:not-sr-only">{item.label}</span>
        </Button>
      ))}
    </div>
  )
}
