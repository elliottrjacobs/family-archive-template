import { GlobeIcon, LinkIcon, NetworkIcon, XIcon } from "lucide-react"
import type { CSSProperties, RefObject } from "react"

import { Button } from "@/components/ui/button"

import type { View } from "./types"

type Props = { view: View; onCopyLink: () => void; onSwitchView: () => void; onClose: () => void; closeRef: RefObject<HTMLButtonElement | null> }

/** The viewer's bar, bottom center. Each button springs in a little after the one before it. */
export function ViewerTools({ view, onCopyLink, onSwitchView, onClose, closeRef }: Props) {
  const tools = [
    { label: "Copy link", icon: <LinkIcon />, onClick: onCopyLink },
    view !== "map" ? { label: "Show on the map", icon: <GlobeIcon />, onClick: onSwitchView } : { label: "Show in the tree", icon: <NetworkIcon />, onClick: onSwitchView },
    { label: view === "map" ? "Back to the map" : view === "branches" ? "Back to branches" : "Back to the tree", icon: <XIcon />, onClick: onClose, ref: closeRef, close: true },
  ]
  return (
    <div className="xv-tools ft-pill" role="toolbar" aria-label="Viewer">
      {tools.map((tool, i) => (
        <Button
          key={tool.label}
          ref={tool.ref}
          variant={tool.close ? "secondary" : "ghost"}
          size="icon"
          className="xv-tool rounded-full"
          style={{ "--i": i } as CSSProperties}
          aria-label={tool.label}
          onClick={tool.onClick}
        >
          {tool.icon}
        </Button>
      ))}
    </div>
  )
}
