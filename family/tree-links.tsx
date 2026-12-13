import type { CSSProperties } from "react"

import type { TreeLayout } from "./types"

type Props = { layout: TreeLayout; line: Set<string> | null }

/** The tree's lines: marriages between partners, and descent from each couple to each child. */
export function TreeLinks({ layout, line }: Props) {
  const on = (ids: string[]) => (line && ids.every((id) => line.has(id)) ? true : undefined)
  const generation = (id: string) => layout.nodes.get(id)?.generation ?? 0
  return (
    <svg className="ft-links" width={layout.width} height={layout.height} aria-hidden="true" data-focus={line ? true : undefined}>
      {layout.marriages.map((link) => (
        <path key={`${link.a}+${link.b}`} className="ft-link" d={link.d} pathLength={1} data-on={on([link.a, link.b])} style={{ "--g": generation(link.a) } as CSSProperties} />
      ))}
      {layout.descents.map((link) => (
        <path
          key={link.child}
          className="ft-link"
          d={link.d}
          // Dashed: hung from a brother's or sister's parents, because this person's own parents aren't recorded.
          data-dashed={link.dashed || undefined}
          pathLength={link.dashed ? undefined : 1}
          // A descent is part of the line when the child and the parent of that line are in it.
          data-on={line && line.has(link.child) && link.parents.some((parent) => line.has(parent)) ? true : undefined}
          style={{ "--g": generation(link.child) - 0.5 } as CSSProperties}
        />
      ))}
    </svg>
  )
}
