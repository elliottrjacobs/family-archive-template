"use client"

import { BookOpenIcon, NetworkIcon, SearchIcon } from "lucide-react"
import { useMemo, useRef, useState } from "react"

import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { portraitThumb } from "./data"
import { familyBranches } from "./family-branches"
import { relationTo } from "./kinship"
import type { Relations } from "./relations"

export type Discoveries = {
  date: string
  profiles: { id: string; new?: boolean; summary?: string }[]
}

type Props = {
  discoveries: Discoveries
  root: string
  relations: Relations
  open: boolean
  covered: boolean
  onChange: (open: boolean) => void
  onPick: (id: string, onChart: boolean) => void
}

const normalize = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")

/** The index is independent of the visible chart. Some relatives only fit when the tree is drawn from their branch. */
export function RecentFinds({ discoveries, relations, root, open, covered, onChange, onPick }: Props) {
  const [search, setSearch] = useState("")
  const [onlyNew, setOnlyNew] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  const scroll = useRef(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const branches = useMemo(() => familyBranches(relations, root), [relations, root])
  const rows = useMemo(() => discoveries.profiles.filter(({ id }) => relations.has(id)).map((entry) => {
    const person = relations.get(entry.id)
    const branch = branches.get(entry.id)
    const kinship = relationTo(relations, root, entry.id)
    const via = branch && kinship === "Relative by marriage" ? ` via ${relations.get(branch.via).name}` : ""
    const relation = [branch?.side, kinship + via].filter(Boolean).join(" · ")
    const summary = person.status === "deceased" ? entry.summary : undefined
    const text = normalize([person.name, person.maiden, ...(person.aka ?? []), summary, relation, person.occupation, entry.id].join(" "))
    return { ...entry, summary, name: person.name, relation, text }
  }), [branches, discoveries, relations, root])
  const filtered = rows.filter(row => (!onlyNew || row.new) && row.text.includes(normalize(search.trim())))
  const reset = () => {
    scroll.current = 0
    if (list.current) list.current.scrollTop = 0
  }
  return (
    <Dialog open={open} onOpenChange={onChange}>
      <div className="ft-pill ft-finds absolute top-[70px] left-4" inert={covered}>
        <DialogTrigger className="hover:bg-muted flex min-h-8 items-center gap-2 rounded-full px-3 text-sm font-medium">
          <BookOpenIcon className="size-4" /> Recent finds
        </DialogTrigger>
      </div>
      <DialogContent
        className="flex max-h-[min(82dvh,740px)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-xl"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          heading.current?.focus()
          if (list.current) list.current.scrollTop = scroll.current
        }}
        onCloseAutoFocus={(event) => { if (covered) event.preventDefault() }}
      >
        <div className="shrink-0 px-5 pt-5 pb-3">
          <p className="text-muted-foreground mb-1 text-xs">{discoveries.date}</p>
          <DialogTitle ref={heading} tabIndex={-1} className="text-xl outline-none">Recent finds</DialogTitle>
          <DialogDescription className="mt-1 text-sm">
            {rows.length} profiles · {rows.filter(row => row.new).length} new to the tree. Relationships to {relations.get(root).name} include links reported by family.
          </DialogDescription>
          <div className="mt-4 flex items-center gap-2">
            <label className="bg-muted/60 focus-within:ring-ring flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 focus-within:ring-1">
              <SearchIcon className="text-muted-foreground size-4 shrink-0" />
              <input type="search" aria-label="Search recent finds" placeholder="Name, side or keyword" className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm" value={search} onChange={event => { reset(); setSearch(event.target.value) }} />
            </label>
            <button type="button" aria-pressed={onlyNew} className="hover:bg-muted aria-pressed:bg-foreground aria-pressed:text-background h-10 rounded-lg border px-3 text-sm" onClick={() => { reset(); setOnlyNew(!onlyNew) }}>New only</button>
          </div>
        </div>
        <ul ref={list} onScroll={event => { scroll.current = event.currentTarget.scrollTop }} className="min-h-0 divide-y overflow-y-auto overscroll-contain border-t px-3 pb-2">
          {!filtered.length && <li className="text-muted-foreground p-5 text-center">No matching profiles.</li>}
          {filtered.map(row => (
            <li key={row.id} className="flex items-center gap-1 py-1">
              <button type="button" onClick={() => onPick(row.id, false)} className="hover:bg-muted flex min-w-0 flex-1 items-start gap-3 rounded-xl p-2.5 text-left">
                {/* eslint-disable-next-line @next/next/no-img-element -- the archive supplies a protected thumbnail or a local placeholder */}
                <img src={portraitThumb(row.id)} alt="" loading="lazy" className="mt-0.5 h-12 w-10 shrink-0 rounded-lg object-cover" />
                <span className="min-w-0">
                  <span className="font-medium">{row.name}</span>
                  {row.new && <span className="text-muted-foreground ml-2 text-xs">New</span>}
                  <span className="text-muted-foreground block text-xs">{row.relation}</span>
                  {row.summary && <span className="mt-1 block text-sm leading-snug">{row.summary}</span>}
                </span>
              </button>
              <button type="button" aria-label={`Show ${row.name} on the tree`} onClick={() => onPick(row.id, true)} className="text-muted-foreground hover:bg-muted hover:text-foreground flex min-h-12 min-w-11 flex-col items-center justify-center gap-1 rounded-lg text-xs">
                <NetworkIcon className="size-4" /> Tree
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
