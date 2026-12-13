/* eslint-disable @next/next/no-img-element -- small thumbnails */
import { XIcon } from "lucide-react"
import { useEffect, useRef } from "react"

import { portraitThumb } from "./data"
import { lifespan } from "./dates"
import { isApproximatePlace, type FamilyPlace, type PlaceFilter } from "./journeys"

type Props = { group: FamilyPlace; filter: PlaceFilter; onPick: (id: string) => void; onClose: () => void }

export function PlaceSheet({ group, filter, onPick, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true })
  }, [])
  const prefix = group.near ? "Nearby places" : { all: "Family in", born: "Born in", lived: "Lived in", died: "Died in" }[filter]
  return (
    <section className="fg-place-sheet" role="dialog" aria-label={`${prefix} ${group.place}`} onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose() } }}>
      <div className="fg-place-heading"><div><small>{prefix}</small><h2>{group.near ? group.place.split(",")[0] : group.place}</h2></div><button ref={closeRef} type="button" aria-label="Close place list" onClick={onClose}><XIcon size={18} /></button></div>
      <p className="fg-explorer-note">{group.people.length} {group.people.length === 1 ? "person" : "people"}{isApproximatePlace(group.place) ? " · approximate region" : ""}</p>
      <ul className="fg-place-people">{group.people.map((person) => <li key={person.id}><button type="button" className="ft-person" onClick={() => onPick(person.id)}><img src={portraitThumb(person.id)} alt="" /><span><strong>{person.name}</strong><small>{lifespan(person)}</small></span></button></li>)}</ul>
    </section>
  )
}
