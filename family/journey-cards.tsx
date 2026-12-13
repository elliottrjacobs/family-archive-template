/* eslint-disable @next/next/no-img-element -- cards are moved every frame by the globe engine */
import type { CSSProperties } from "react"

import { memoryThumb, portraitThumb } from "./data"
import { shortYear } from "./dates"
import type { Memory, Person, Stop } from "./types"

type Props = { person: Person; places: Stop[][]; memories: Memory[]; onOpen: (id: string) => void }

const WORDS = { born: "Born", lived: "Lived", died: "Died" }

/** What happened at one place: "Born 1858", "Lived 1913, 1919". */
function label(stops: Stop[]) {
  const kinds = [...new Set(stops.map((stop) => stop.kind))]
  return kinds
    .map((kind) => [WORDS[kind], stops.filter((stop) => stop.kind === kind && stop.year).map((stop) => shortYear(stop.date ?? String(stop.year))).join(", ")].filter(Boolean).join(" "))
    .join(" · ")
}

/**
 * One person's journey on the globe, after sv-globe's polaroids: a card at
 * each place they were born, lived or died, tilted a little, with their
 * portrait at the birthplace and a photo from that place where there is one.
 */
export function JourneyCards({ person, places, memories, onOpen }: Props) {
  return places.map((stops, i) => {
    const place = stops[0].place
    const born = stops.some((stop) => stop.kind === "born")
    const photo = memories.find((memory) => memory.kind === "photo" && memory.place === place)
    return (
      <div
        key={place}
        className="fg-stop"
        data-lat={stops[0].at[0]}
        data-lon={stops[0].at[1]}
        style={{ "--tilt": `${(i % 2 ? 1 : -1) * (2 + (i % 3))}deg`, "--i": i } as CSSProperties}
      >
        <span className="fg-dot" />
        <button type="button" className="fg-card" data-person="" aria-label={`${person.name}: ${label(stops)}, ${place}`} onClick={() => onOpen(person.id)}>
          {born ? (
            <img className="fg-card-img fg-card-portrait" src={portraitThumb(person.id)} alt="" draggable={false} data-portrait={person.id} />
          ) : photo ? (
            <img className="fg-card-img" src={memoryThumb(photo.id)} alt="" draggable={false} />
          ) : null}
          <span className="fg-card-caption">
            <span className="fg-card-place">{place.split(",")[0]}</span>
            <span>{label(stops)}</span>
          </span>
        </button>
      </div>
    )
  })
}
