/* eslint-disable @next/next/no-img-element -- retain readable original documents without cropping */
import { ArrowUpRightIcon } from "lucide-react"

import type { PersonSource } from "./types"

export function PersonRecords({ sources }: { sources: PersonSource[] }) {
  if (!sources.length) return null
  return (
    <section className="mt-6 max-w-prose" aria-label="Historical records">
      <h3 className="mb-2 text-sm font-medium">Records <span className="text-muted-foreground font-normal">({sources.length})</span></h3>
      <div className="divide-border divide-y rounded-lg border px-3">
        {sources.map((source, i) => (
          <details key={i} className="py-3">
            <summary className="cursor-pointer text-sm leading-relaxed focus-visible:outline-2 focus-visible:outline-offset-4">{source.title}</summary>
            {source.detail && <p className="text-muted-foreground mt-3 text-xs leading-relaxed">{source.detail}</p>}
            <ul className="my-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {source.documents?.map((document) => (
                <li key={document.url}>
                  <a href={document.url} target="_blank" rel="noreferrer" className="bg-muted/30 hover:bg-muted block rounded-md border p-2 text-xs underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`Open ${document.label}: ${source.title}`}>
                    {document.format === "image" && <img src={document.url} alt={`${source.title} — ${document.label}`} loading="lazy" className="mb-2 h-36 w-full object-contain" />}
                    {document.label} <ArrowUpRightIcon aria-hidden="true" className="text-muted-foreground inline size-3.5 align-text-bottom" strokeWidth={1.5} />
                  </a>
                </li>
              ))}
            </ul>
            {source.url && <a href={source.url} target="_blank" rel="noreferrer" className="text-muted-foreground text-xs underline underline-offset-2">Source record <ArrowUpRightIcon aria-hidden="true" className="inline size-3.5 align-text-bottom" strokeWidth={1.5} /></a>}
          </details>
        ))}
      </div>
    </section>
  )
}
