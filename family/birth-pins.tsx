/* eslint-disable @next/next/no-img-element -- small faces moved every frame by the globe engine */
import type { CSSProperties } from "react"

import { portraitThumb } from "./data"
import type { FamilyPlace, PlaceFilter } from "./journeys"

export type Birthplace = FamilyPlace

type Props = { groups: Birthplace[]; filter?: PlaceFilter; onPick: (group: Birthplace, pin: HTMLElement) => void }

/**
 * Recorded family places on the globe: a stack of up to three faces per place.
 * The engine merges pins that would overlap, writes the total on the one left
 * showing, and marks it `data-cluster`.
 */
export function BirthPins({ groups, filter = "all", onPick }: Props) {
  const prefix = { all: "Family in", born: "Born in", lived: "Lived in", died: "Died in" }[filter]
  return groups.map((group) => (
    <button
      key={group.place}
      type="button"
      className="fg-pin"
      data-lat={group.at[0]}
      data-lon={group.at[1]}
      data-weight={group.people.length}
      data-people={group.people.map((person) => person.id).join(",")}
      data-pin=""
      data-place={group.place}
      data-person=""
      data-label={`${prefix} ${group.place}`}
      aria-label={`${prefix} ${group.place}: ${group.people.length} people`}
      onClick={(event) => onPick(group, event.currentTarget)}
    >
      {group.people.slice(0, 3).map((person, i) => (
        <img key={person.id} className="fg-face" src={portraitThumb(person.id)} alt="" draggable={false} data-portrait={person.id} style={{ "--i": i } as CSSProperties} />
      ))}
      <span className="fg-count" data-count="" />
      <span className="fg-pin-label" aria-hidden="true">{group.place.split(",")[0]}</span>
    </button>
  ))
}
