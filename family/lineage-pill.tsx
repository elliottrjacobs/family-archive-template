"use client"

import { XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

type Props = { prefix: string; name: string; onClear: () => void; label: string }

/** Bottom center while someone is picked out: whose line (or journey) it is, and a way back to everyone. */
export function LineagePill({ prefix, name, onClear, label }: Props) {
  return (
    <div className="ft-pill ft-line">
      <span className="truncate text-sm">
        <span className="text-muted-foreground">{prefix} </span>
        {name}
      </span>
      <Button variant="ghost" size="icon" className="shrink-0 rounded-full" aria-label={label} onClick={onClear}>
        <XIcon />
      </Button>
    </div>
  )
}
