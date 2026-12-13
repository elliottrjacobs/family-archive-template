/* eslint-disable @next/next/no-img-element -- small fixed thumbnails */
import { portraitThumb } from "./data"
import { lifespan } from "./dates"
import type { Person } from "./types"

type Props = { groups: { label: string; people: Person[] }[]; onPick: (id: string) => void }

/** Parents, partner, children and siblings, each a button that jumps to that person. */
export function FamilyLinks({ groups, onPick }: Props) {
  return (
    <div className="grid gap-5">
      {groups
        .filter((group) => group.people.length)
        .map((group) => (
          <section key={group.label}>
            <h2 className="text-muted-foreground text-sm">{group.label}</h2>
            <ul className="mt-2 grid gap-1">
              {group.people.map((person) => (
                <li key={person.id}>
                  <button
                    type="button"
                    onClick={() => onPick(person.id)}
                    className="hover:bg-foreground/5 active:bg-foreground/10 -mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-3 rounded-lg p-1.5 text-left transition-colors duration-200"
                  >
                    <img src={portraitThumb(person.id)} alt="" className="bg-muted h-12 w-[38px] shrink-0 rounded-md object-cover" draggable={false} />
                    <span className="grid min-w-0 text-sm leading-tight">
                      <span className="truncate">{person.name}</span>
                      <span className="text-muted-foreground">{lifespan(person)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  )
}
