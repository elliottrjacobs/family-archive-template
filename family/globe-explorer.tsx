/* eslint-disable @next/next/no-img-element -- local archive thumbnails */
import { ChevronDownIcon, ChevronLeftIcon, MapPinIcon, SearchIcon, XIcon } from "lucide-react"
import { useState } from "react"

import { portraitThumb } from "./data"
import { formatDate, lifespan } from "./dates"
import { isApproximatePlace, type FamilyPlace, type PlaceFilter } from "./journeys"
import type { Person, Stop } from "./types"

type Props = {
  groups: FamilyPlace[]; people: Person[]; filter: PlaceFilter; onFilter: (filter: PlaceFilter) => void
  person: Person | null; stops: Stop[]; unavailable: boolean
  onPlace: (place: FamilyPlace) => void; onSelect: (id: string | null) => void
  onOpen: (id: string) => void; onStop: (stop: Stop) => void
}
const WORDS = { born: "Born", lived: "Lived", died: "Died" }

/** A text alternative to the globe, including people without a mapped birthplace. */
export function GlobeExplorer({ groups, people, filter, onFilter, person, stops, unavailable, onPlace, onSelect, onOpen, onStop }: Props) {
  const [expanded, setExpanded] = useState(Boolean(person) || unavailable)
  const isExpanded = expanded || unavailable
  const [query, setQuery] = useState("")
  const normalized = query.trim().toLocaleLowerCase()
  const matches = groups.filter((group) => group.place.toLocaleLowerCase().includes(normalized))
  const foundPeople = normalized ? people.filter((p) => [p.name, p.maiden, ...(p.aka ?? [])].some((name) => name?.toLocaleLowerCase().includes(normalized))) : []
  const mappedCount = new Set(groups.flatMap((group) => group.people.map((p) => p.id))).size
  const stopCount = new Set(stops.map((s) => s.place)).size
  return (
    <section className="fg-explorer" aria-label={person ? `${person.name}'s places` : "Explore family places"}>
      <button type="button" className="fg-explorer-heading" aria-expanded={isExpanded} aria-controls="globe-explorer-content" onClick={() => setExpanded(!expanded)}>
        <MapPinIcon size={17} aria-hidden="true" />
        <span><strong>{person ? person.name : "Explore places"}</strong><small>{person ? `${stopCount} recorded ${stopCount === 1 ? "place" : "places"}` : `${groups.length} places · ${mappedCount} people`}</small></span>
        <ChevronDownIcon size={16} className={isExpanded ? "fg-chevron-open" : ""} aria-hidden="true" />
      </button>
      {isExpanded && <div id="globe-explorer-content" className="fg-explorer-content">
        {unavailable && <p className="fg-explorer-note" role="status">The 3D globe is unavailable in this browser. You can still explore every recorded place below.</p>}
        {person ? <>
          <div className="fg-explorer-actions"><button type="button" onClick={() => onSelect(null)}><ChevronLeftIcon size={15} /> All places</button><button type="button" onClick={() => onOpen(person.id)}>View profile</button></div>
          {stops.length ? <ol className="fg-timeline">{stops.map((stop, i) => <li key={`${stop.kind}-${stop.place}-${i}`}>
            <button type="button" onClick={() => onStop(stop)} aria-label={`Focus ${stop.place}, ${WORDS[stop.kind].toLowerCase()} ${formatDate(stop.date)}`}>
              <span className="fg-event">{WORDS[stop.kind]}{stop.date ? ` · ${formatDate(stop.date)}` : " · date unknown"}</span><strong>{stop.place}</strong>
              {isApproximatePlace(stop.place) && <small>Approximate location within the region</small>}{stop.note && <small>{stop.note}</small>}
            </button></li>)}</ol> : <p className="fg-explorer-note">No precise places have been recorded for {person.name.split(" ")[0]} yet.</p>}
          {person.dateNote && <p className="fg-explorer-note">{person.dateNote}</p>}
        </> : <>
          <label className="fg-search"><SearchIcon size={16} aria-hidden="true" /><input aria-label="Search places or people" placeholder="Find a place or person…" value={query} onChange={(e) => setQuery(e.target.value)} />{query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")}><XIcon size={16} /></button>}</label>
          <label className="fg-filter">Show <select aria-label="Filter places by event" value={filter} onChange={(e) => onFilter(e.target.value as PlaceFilter)}><option value="all">All recorded places</option><option value="born">Birthplaces</option><option value="lived">Residences</option><option value="died">Death places</option></select></label>
          <div className="fg-results" aria-live="polite">
            {matches.length > 0 && <ul aria-label="Places">{matches.map((group) => <li key={group.place}><button type="button" className="fg-place-result" onClick={() => onPlace(group)}><span><strong>{group.place}</strong>{isApproximatePlace(group.place) && <small>Region · approximate</small>}</span><span className="fg-result-count">{group.people.length}<span className="sr-only"> {group.people.length === 1 ? "person" : "people"}</span></span></button></li>)}</ul>}
            {foundPeople.length > 0 && <><p className="fg-result-label">People</p><ul aria-label="People">{foundPeople.map((p) => <li key={p.id}><button type="button" className="ft-person" onClick={() => onSelect(p.id)}><img src={portraitThumb(p.id)} alt="" /><span><strong>{p.name}</strong><small>{lifespan(p)}</small></span></button></li>)}</ul></>}
            {!matches.length && !foundPeople.length && <p className="fg-explorer-note">No places or people match “{query}”. Try another name or spelling.</p>}
          </div>
          <p className="fg-explorer-note">{mappedCount} of {people.length} people have a mapped {filter === "all" ? "place" : {born:"birthplace", lived:"residence", died:"death place"}[filter]}. Unknown locations are left off the globe.</p>
        </>}
        <details className="fg-map-help"><summary>About this map</summary><p>Drag to turn; pinch or use + and − to zoom. With the globe focused, use the arrow keys to turn and 0 to reset.</p><p>Lines connect recorded places; they do not establish a travel route. Region markers are approximate. Dates retain the uncertainty in the records.</p></details>
      </div>}
    </section>
  )
}
