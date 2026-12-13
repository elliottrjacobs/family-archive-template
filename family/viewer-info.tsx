import { ArrowDownIcon } from "lucide-react"
import { useRef, type CSSProperties } from "react"

import { TEXT } from "./data"
import { ageAtDeath, formatDate } from "./dates"
import { FamilyLinks } from "./family-links"
import { MemoryRow } from "./memory-row"
import { PersonRecords } from "./person-records"
import type { Relations } from "./relations"
import { RevealText } from "./reveal-text"
import type { Memory, Person } from "./types"

type Props = {
  person: Person
  relations: Relations
  relation: string | null
  memories: Memory[]
  switched: boolean
  onPick: (id: string) => void
  onOpenMemory: (id: string, list: string[]) => void
}

const partnerLabel = (spouses: Person[]) =>
  spouses.length !== 1 ? "Partners" : spouses[0].sex === "f" ? "Wife" : spouses[0].sex === "m" ? "Husband" : "Spouse"

/** "8 June 1924, Bath, England"; either part may be missing. */
const when = (date: string | null | undefined, place: string | null | undefined) => [formatDate(date), place].filter(Boolean).join(", ")

type Fact = { label: string; value: string; note?: string | null }

/**
 * The bold words that open the story. Bios begin with the person's name
 * when known. Those words are set bold. Otherwise the
 * name (with "née") comes first, as a title.
 */
function opening(person: Person) {
  const words = person.bio.split(" ")
  const first = person.name.replace(/^(Mrs?|Ms|Dr)\.?\s+/, "").split(" ")[0]
  if (person.bio && words.slice(0, 3).some((word) => word.replace(/[^A-Za-z]/g, "") === first.replace(/[^A-Za-z]/g, ""))) {
    let n = 0
    while (n < words.length && n < 6 && /^[“"(]?[A-Z]/.test(words[n])) {
      n += 1
      if (/[,.;:]$/.test(words[n - 1])) break
    }
    if (n > 0) return { lead: words.slice(0, n).join(" "), text: words.slice(n).join(" ") }
  }
  return { lead: person.maiden ? `${person.name}, née ${person.maiden}.` : `${person.name}.`, text: person.bio }
}

/** Under the portrait: the life story, the dates and places, and the family. Keyed by person, so it replays. */
export function ViewerInfo({ person, relations, relation, memories, switched, onPick, onOpenMemory }: Props) {
  const delay = switched ? TEXT.switchDelayMs : TEXT.openDelayMs
  const age = ageAtDeath(person)
  const spouses = relations.spousesOf(person.id)
  const died =
    person.status === "living"
      ? { label: "Died", value: "Living" }
      : person.died
        ? {
            label: "Died",
            value: [when(person.died.date, person.died.place), age ? `aged ${age.approx ? "about " : ""}${age.age}` : ""].filter(Boolean).join(", "),
            note: person.died.note,
          }
        : person.status === "deceased"
          ? { label: "Died", value: "Date and place not known" }
          : null
  const facts: Fact[] = [
    { label: "Born", value: when(person.born.date, person.born.place) || "Date and place not known", note: person.born.note },
    ...(died ? [died] : []),
    ...relations.couplesOf(person.id).map((couple) => {
      const spouse = relations.get(couple.partners[0] === person.id ? couple.partners[1] : couple.partners[0])
      return { label: couple.kind === "partner" ? "Partner" : "Married", value: [spouse.name, when(couple.married?.date, couple.married?.place)].filter(Boolean).join(", "), note: couple.note }
    }),
    ...(person.burial ? [{ label: "Buried", value: person.burial }] : []),
    ...(person.occupation ? [{ label: "Work", value: person.occupation }] : []),
    ...(person.immigration ? [{ label: "Arrived", value: person.immigration }] : []),
    ...(person.aka?.length ? [{ label: "Also known as", value: person.aka.join(", ") }] : []),
  ]
  const { lead, text } = opening(person)
  const records = (person.sources ?? []).filter((source) => source.documents?.length)
  const recordList = useRef<HTMLDivElement>(null)
  const jumpToRecords = () => {
    const first = recordList.current?.querySelector("details")
    if (!first) return
    first.open = true
    first.querySelector("summary")?.focus({ preventScroll: true })
    recordList.current?.scrollIntoView({ block: "start" })
  }
  const citations = (person.sources ?? []).filter((source) => !source.documents?.length)

  return (
    <div className="xv-info" style={{ "--rl-base": `${delay}ms` } as CSSProperties}>
      <div className="min-w-0">
        {relation && relation !== "You" && <p className="xv-relation text-muted-foreground mb-2 text-sm">Your {relation.toLowerCase()}</p>}
        {records.length > 0 && (
          <button type="button" onClick={jumpToRecords} className="hover:bg-muted mb-3 rounded-full border px-3 py-1.5 text-sm font-medium">
            View {records.length} {records.length === 1 ? "record" : "records"} <ArrowDownIcon aria-hidden="true" className="inline size-4 align-text-bottom" />
          </button>
        )}
        <RevealText lead={lead} text={text} delayMs={delay} className="text-muted-foreground text-lg leading-snug text-pretty sm:text-xl" />
        <dl className="xv-after mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {facts.map((fact, i) => (
            <div key={i} className="contents">
              <dt className="text-muted-foreground">{fact.label}</dt>
              <dd>
                {fact.value}
                {fact.note && <span className="text-muted-foreground block text-xs">{fact.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
        {person.dateNote && <p className="xv-after text-muted-foreground mt-3 max-w-prose text-xs">{person.dateNote}</p>}
        {records.length > 0 && <div ref={recordList} className="scroll-mt-6"><PersonRecords sources={records} /></div>}
        {(citations.length || person.portraitCredit) ? (
          <details className="xv-after text-muted-foreground mt-4 max-w-prose text-xs">
            <summary className="w-fit cursor-pointer py-1">{person.portraitCredit ? "Sources & photograph" : "Sources"}</summary>
            {person.portraitCredit && <p className="mt-2 leading-relaxed">{person.portraitCredit}</p>}
            {citations.length ? (
              <ul className="mt-2 space-y-3">
                {citations.map((source, i) => (
                  <li key={i} className="leading-relaxed">
                    {source.url ? <a href={source.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{source.title}</a> : <span>{source.title}</span>}
                    {source.detail && <span className="block">{source.detail}</span>}
                  </li>
                ))}
              </ul>
            ) : null}
          </details>
        ) : null}
        {memories.length > 0 && <MemoryRow memories={memories} onOpen={(id) => onOpenMemory(id, memories.map((memory) => memory.id))} />}
      </div>
      <div className="xv-after xv-more">
        {person.parentNote && <p className="text-muted-foreground mb-4 max-w-prose text-xs leading-relaxed">{person.parentNote}</p>}
        <FamilyLinks
          onPick={onPick}
          groups={[
            { label: "Parents", people: relations.parentsOf(person.id) },
            { label: relations.couplesOf(person.id).some((couple) => couple.kind === "partner") ? "Partners" : partnerLabel(spouses), people: spouses },
            { label: "Children", people: relations.childrenOf(person.id) },
            { label: "Siblings", people: relations.siblingsWith(person.id).filter((sibling) => sibling.id !== person.id) },
            // Parents of someone whose own parents aren't recorded, but whose brother's or sister's are.
            ...(person.parents.length ? [] : [{ label: "Siblings’ parents", people: relations.lineParents(person.id).map(relations.get) }]),
          ]}
        />
      </div>
    </div>
  )
}
