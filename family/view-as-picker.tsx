"use client"

/* eslint-disable @next/next/no-img-element -- small fixed thumbnails */
import { UsersIcon } from "lucide-react"
import { useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

import { people, portraitThumb } from "./data"
import { lifespan } from "./dates"

type Props = { me: string | null; onChange: (id: string | null) => void }

/** Whose point of view the tree is drawn from: everyone, or one person at the bottom with their ancestors above. */
export function ViewAsPicker({ me, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const byName = useMemo(() => [...people].sort((a, b) => a.name.localeCompare(b.name)), [])
  const person = people.find((p) => p.id === me) ?? null
  const choose = (id: string | null) => {
    setOpen(false)
    onChange(id)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="gap-1.5 rounded-full sm:w-auto sm:px-3" aria-label={`Viewing as ${person ? person.name : "everyone"}`}>
          {person ? <img src={portraitThumb(person.id)} alt="" className="size-6 rounded-full object-cover" /> : <UsersIcon />}
          <span className="sr-only sm:not-sr-only">{person ? person.name.split(" ")[0] : "Everyone"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        <Command>
          <CommandInput placeholder="View the tree as…" />
          <CommandList className="max-h-[min(360px,60dvh)]">
            <CommandEmpty>No one by that name.</CommandEmpty>
            <CommandGroup>
              <CommandItem value="everyone" data-checked={!person} onSelect={() => choose(null)}>
                <UsersIcon />
                Everyone
              </CommandItem>
            </CommandGroup>
            <CommandGroup heading="View as">
              {byName.map((p) => (
                <CommandItem key={p.id} value={`${p.name} ${p.maiden ?? ""} ${(p.aka ?? []).join(" ")} ${p.id}`} data-checked={p.id === me} onSelect={() => choose(p.id)}>
                  <img src={portraitThumb(p.id)} alt="" className="size-7 rounded-full object-cover" />
                  <span className="min-w-0">
                    <span className="block truncate">{p.name}</span>
                    <span className="text-muted-foreground block text-xs">{lifespan(p)}</span>
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
