import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"

import { parse } from "yaml"

import { isValidDate } from "@/family/dates"
import type { ArchiveData, Couple, Event, LifeStatus, PhotoMemory, Person } from "@/family/types"

/** The request chooses a dataset on the server, never from a URL parameter. */
type Front = {
  name?: unknown
  maiden?: unknown
  aka?: unknown
  sex?: unknown
  status?: unknown
  born?: unknown
  died?: unknown
  parents?: unknown
  siblings?: unknown
  inferParentsFromSiblings?: unknown
  spouses?: unknown
  burial?: unknown
  occupation?: unknown
  immigration?: unknown
  lived?: unknown
  images?: unknown
  dateNote?: unknown
  parentNote?: unknown
  sources?: unknown
  portraitCredit?: unknown
}

type ImageEntry = { file: string; title?: string; caption?: string; year?: number; place?: string; people?: string[] }

export type Site = { title: string; root: string }

const STATUSES: LifeStatus[] = ["living", "possibly-living", "deceased"]
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined)
const list = (value: unknown) => (Array.isArray(value) ? value.map(String) : [])
/** "wedding portrait.JPG" → "wedding-portrait" */
export const imageSlug = (file: string) =>
  path
    .basename(file, path.extname(file))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

function splitFile(source: string) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source)
  if (!match) throw new Error("must start with a --- front matter block")
  return { front: (parse(match[1]) ?? {}) as Front, body: match[2].trim() }
}

export function loadArchive(dataset: "example" | "content"): ArchiveData & { site: Site } {
  const root = dataset === "example" ? path.join(process.cwd(), "example") : path.join(process.cwd(), "content")
  const peopleDir = path.join(root, "people")
  const media = path.join(root, "media")
  const problems: string[] = []
  const site = JSON.parse(readFileSync(path.join(root, "site.json"), "utf8")) as Site
  const places = JSON.parse(readFileSync(path.join(root, "places.json"), "utf8")) as Record<string, [number, number] | string>
  delete places._note

  const people: Person[] = []
  const spouseEntries: { from: string; to: string; married: Event | null; kind: "spouse" | "partner"; note?: string }[] = []
  const imageEntries: { person: string; image: ImageEntry }[] = []

  for (const file of readdirSync(peopleDir).filter((name) => name.endsWith(".md")).sort()) {
    const id = file.slice(0, -3)
    const where = `${dataset}/people/${file}`
    if (!/^[a-z0-9-]+$/.test(id)) problems.push(`${where}: use lowercase letters, digits and hyphens in filenames`)
    let parsed: ReturnType<typeof splitFile>
    try {
      parsed = splitFile(readFileSync(path.join(peopleDir, file), "utf8"))
    } catch (error) {
      problems.push(`${where}: ${(error as Error).message}`)
      continue
    }
    const { front, body } = parsed
    if (/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u20E3]/u.test(JSON.stringify(parsed))) problems.push(`${where}: remove emoji from the record`)
    const event = (value: unknown, label: string): Event => {
      const raw = (value ?? {}) as Record<string, unknown>
      const date = raw.date === null || raw.date === undefined || raw.date === "" ? null : String(raw.date)
      if (date && !isValidDate(date)) problems.push(`${where}: ${label} date "${date}" is not like 1924-06-08, 1924-06, 1924, "about 1871" or "before 1950"`)
      return { date, place: text(raw.place) ?? null, note: text(raw.note) ?? null }
    }
    const name = text(front.name)
    if (!name) problems.push(`${where}: missing name`)
    const sex = String(front.sex ?? "u")
    if (!["f", "m", "u"].includes(sex)) problems.push(`${where}: sex must be f, m or u`)
    const status = String(front.status ?? "") as LifeStatus
    if (!STATUSES.includes(status)) problems.push(`${where}: status must be ${STATUSES.join(", ")}`)
    if (status !== "deceased" && (body || front.died)) problems.push(`${where}: omit biography and death information for living or possibly living people`)
    const died = front.died ? event(front.died, "died") : null

    const sources = (Array.isArray(front.sources) ? front.sources : []).map((source, i) => {
      const raw = (source ?? {}) as Record<string, unknown>
      const title = text(raw.title)
      const url = text(raw.url)
      if (!title) problems.push(`${where}: source ${i + 1} needs a title`)
      if (url) {
        try {
          if (!["https:", "http:"].includes(new URL(url).protocol)) throw new Error("unsafe protocol")
        } catch {
          problems.push(`${where}: source ${i + 1} needs an absolute http(s) URL`)
        }
      }
      const documents = (Array.isArray(raw.documents) ? raw.documents : []).map((document, j) => {
        const entry = (document ?? {}) as Record<string, unknown>
        const file = text(entry.file) ?? ""
        const label = text(entry.label)
        if (!/^[a-z0-9-]+\/[a-z0-9-]+\.(jpg|png|webp|pdf)$/.test(file)) {
          problems.push(`${where}: source ${i + 1}, document ${j + 1} needs a safe person/file path`)
        } else if (!existsSync(path.join(root, "records", file))) {
          problems.push(`${where}: missing record ${file}`)
        }
        if (!label) problems.push(`${where}: source ${i + 1}, document ${j + 1} needs a label`)
        if (status !== "deceased") problems.push(`${where}: historical records may only be attached to deceased people`)
        return { url: `/records/${file}`, label: label ?? "Original", format: file.endsWith(".pdf") ? "pdf" as const : "image" as const }
      })
      return { title: title ?? "Source", url, detail: text(raw.detail), documents }
    })

    for (const spouse of Array.isArray(front.spouses) ? front.spouses : []) {
      const entry = (typeof spouse === "string" ? { id: spouse } : spouse) as Record<string, unknown>
      const married = entry.married ? String(entry.married) : null
      const kind = entry.kind ?? "spouse"
      if (kind !== "spouse" && kind !== "partner") problems.push(`${where}: couple kind must be spouse or partner`)
      if (kind === "partner" && married) problems.push(`${where}: an unmarried partnership cannot have a marriage date`)
      if (married && !isValidDate(married)) problems.push(`${where}: marriage date "${married}" is not a valid date`)
      spouseEntries.push({
        from: id,
        to: String(entry.id),
        kind: kind === "partner" ? "partner" : "spouse",
        note: text(entry.note),
        married: married || text(entry.place) ? { date: married, place: text(entry.place) ?? null } : null,
      })
    }
    for (const image of Array.isArray(front.images) ? front.images : []) imageEntries.push({ person: id, image: image as ImageEntry })

    const portraitFile = path.join(media, "portraits", `${id}.webp`)
    people.push({
      id,
      name: name ?? id,
      maiden: text(front.maiden),
      aka: list(front.aka),
      sex: sex as Person["sex"],
      status,
      born: event(front.born, "born"),
      died: died && (died.date || died.place) ? died : null,
      parents: list(front.parents),
      siblings: list(front.siblings),
      inferParentsFromSiblings: front.inferParentsFromSiblings !== false,
      bio: status === "deceased" ? body : "",
      lived: Array.isArray(front.lived)
        ? front.lived.flatMap((stop) => {
            const s = stop as Record<string, unknown>
            return text(s.place) && Number(s.year) ? [{ place: String(s.place), year: Number(s.year), note: text(s.note) }] : []
          })
        : [],
      burial: text(front.burial),
      occupation: text(front.occupation),
      immigration: text(front.immigration),
      dateNote: text(front.dateNote),
      parentNote: text(front.parentNote),
      sources: status === "deceased" ? sources : [],
      portraitCredit: text(front.portraitCredit),
      portrait: existsSync(portraitFile) ? { full: `/media/portraits/${id}.webp`, thumb: `/media/portraits/thumbs/${id}.webp` } : null,
    })
  }

  const ids = new Set(people.map((person) => person.id))
  for (const person of people) {
    for (const other of [...person.parents, ...(person.siblings ?? [])]) {
      if (!ids.has(other)) problems.push(`${dataset}/people/${person.id}.md: no person "${other}"`)
    }
  }

  const byId = new Map(people.map((p) => [p.id, p]))
  const done = new Set<string>()
  const visiting = new Set<string>()
  function visit(id: string) {
    if (done.has(id)) return
    if (visiting.has(id)) {
      problems.push(`${dataset}/people/${id}.md: parent cycle`)
      return
    }
    visiting.add(id)
    for (const parent of byId.get(id)?.parents ?? []) visit(parent)
    visiting.delete(id)
    done.add(id)
  }
  for (const person of people) visit(person.id)

  // Couples: either partner's file may list the marriage; details from whichever has them.
  const couples = new Map<string, Couple>()
  for (const { from, to, married, kind, note } of spouseEntries) {
    if (from === to) problems.push(`${dataset}/people/${from}.md: cannot be own partner`)
    if (!ids.has(to)) {
      problems.push(`${dataset}/people/${from}.md: spouse "${to}" has no file`)
      continue
    }
    const key = [from, to].sort().join("+")
    const existing = couples.get(key)
    if (!existing) couples.set(key, { partners: [from, to], married, kind, note })
    else {
      if (existing.kind !== kind) problems.push(`${key}: conflicting spouse/partner classification`)
      if (!existing.married && married) existing.married = married
      if (!existing.note && note) existing.note = note
    }
  }

  const memories: PhotoMemory[] = []
  for (const { person, image } of imageEntries) {
    const slug = imageSlug(String(image.file ?? ""))
    const src = `/media/images/${person}/${slug}.webp`
    if (!slug || !existsSync(path.join(root, src))) {
      problems.push(`${dataset}/people/${person}.md: image "${image.file}" has not been processed (put it in images/${person}/ and run npm run images)`)
      continue
    }
    const holder = people.find((p) => p.id === person)!
    memories.push({
      kind: "photo",
      id: `${person}--${slug}`,
      people: [person, ...(image.people ?? []).filter((other) => ids.has(other))],
      title: image.title ?? image.caption ?? slug.replace(/-/g, " "),
      caption: image.caption ?? "",
      year: Number(image.year) || 0,
      place: image.place ?? holder.born.place ?? "",
      src,
      thumb: `/media/images/${person}/thumbs/${slug}.webp`,
    })
  }

  if (!ids.has(site.root)) problems.push(`${dataset}/site.json: root "${site.root}" has no file`)
  if (problems.length) throw new Error(`The family archive content has ${problems.length} problem(s):\n- ${problems.join("\n- ")}`)

  const coords: Record<string, [number, number]> = {}
  for (const [place, at] of Object.entries(places)) {
    if (!Array.isArray(at) || at.length !== 2 || !at.every(Number.isFinite) || Math.abs(at[0]) > 90 || Math.abs(at[1]) > 180) {
      throw new Error(`${dataset}/places.json: invalid coordinates for ${place}`)
    }
    coords[place] = at
  }
  return { site, family: { root: site.root, people, couples: [...couples.values()] }, places: coords, memories, stories: [] }
}
