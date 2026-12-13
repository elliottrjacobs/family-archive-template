/**
 * A date as the archive knows it: "1924-06-08", "1924-06", "1924", optionally
 * qualified ("about 1871", "before 2010-05-06", "after 1935"), or a range of
 * years ("about 1880–1883"). See dates.ts.
 */
export type DateText = string

/** When and where something happened; either part may be unknown. */
export type Event = { date: DateText | null; place: string | null; note?: string | null }

/** Living people, and people who may be living, get no written story. */
export type LifeStatus = "living" | "possibly-living" | "deceased"

/** Short citations; local research paths stay in the Markdown files on the server. */
export type PersonSource = {
  title: string
  url?: string
  detail?: string
  documents?: { url: string; label: string; format: "image" | "pdf" }[]
}

export type Person = {
  id: string
  /** The name they were known by (married name, where it changed). */
  name: string
  /** Birth surname, when it differs from `name`. */
  maiden?: string
  /** Nicknames, names in other languages, earlier spellings. */
  aka?: string[]
  /** "u" when the records don't say. */
  sex: "f" | "m" | "u"
  status: LifeStatus
  born: Event
  /** null while living, or when nothing at all is known about the death. */
  died: Event | null
  /** Ids of the parents recorded in the archive (none for the oldest people recorded). */
  parents: string[]
  /** Brothers and sisters recorded without parents in common (rare). */
  siblings?: string[]
  /** False when a sibling link does not establish this person's parents. */
  inferParentsFromSiblings?: boolean
  bio: string
  /** Where they moved to after they were born, in order (a place named in places.json). */
  lived?: { place: string; year: number; note?: string }[]
  burial?: string
  occupation?: string
  immigration?: string
  /** A note on a doubtful date, shown under the dates. */
  dateNote?: string
  /** Evidence qualifications for the parent links, when needed. */
  parentNote?: string
  sources?: PersonSource[]
  portraitCredit?: string
  /** Portrait URLs, or null when there is no photo yet (a drawn placeholder is shown). */
  portrait: { full: string; thumb: string } | null
}

type MemoryBase = { id: string; people: string[]; title: string; year: number; place: string }
/** A curated photo or document. `src` and `thumb` are URLs under /media/images/<person>/. */
export type PhotoMemory = MemoryBase & { kind: "photo"; caption: string; painting?: boolean; src: string; thumb: string }
export type LetterMemory = MemoryBase & { kind: "letter"; from: string; to: string; body: string[]; sign: string; translated?: boolean; postcard?: boolean }
export type RecipeMemory = MemoryBase & { kind: "recipe"; note: string; ingredients: string[]; method: string[] }
/** Something kept from a person's life: a photo, a letter or a recipe card. */
export type Memory = PhotoMemory | LetterMemory | RecipeMemory

export type View = "tree" | "branches" | "map"
/** One stop of a guided story: who it's about, where to look, and what to say. */
export type StoryStep = { person: string; view: View; memory?: string; text: string }
export type Story = { id: string; title: string; summary: string; steps: StoryStep[] }

/** A place on someone's journey, with its latitude and longitude. */
export type Stop = { kind: "born" | "lived" | "died"; place: string; year: number | null; date?: string | null; note?: string | null; at: [number, number] }

export type Couple = { partners: [string, string]; married: Event | null; kind?: "spouse" | "partner"; note?: string }

export type Family = { root: string; people: Person[]; couples: Couple[] }

/** Everything the page hands the client: read from content/ on the server, never bundled as a static file. */
export type ArchiveData = {
  family: Family
  places: Record<string, [number, number]>
  memories: Memory[]
  stories: Story[]
}

/**
 * A person's tile in tree space: top-left corner of the portrait, and the generation (0 = oldest).
 * `hidden` counts descendants left off this chart because there is no room for them on it.
 */
export type Node = { id: string; x: number; y: number; generation: number; hidden?: number }

/** A line between partners, level with the middle of their portraits. */
export type MarriageLink = { a: string; b: string; d: string }

/** A line from the parents (their marriage line, or a single parent) down to one child. */
export type DescentLink = { parents: string[]; child: string; d: string; dashed?: boolean }

/** Where a phone opens the tree: a tree point kept near a screen edge. */
export type Opening = { x: number; y: number; edge: "top" | "bottom" | "left" }

export type TreeLayout = {
  nodes: Map<string, Node>
  opening: Opening
  marriages: MarriageLink[]
  descents: DescentLink[]
  width: number
  height: number
}

export type Point = { x: number; y: number }

export type Viewport = { w: number; h: number }

/** A rectangle described by its top-left corner, in viewport pixels. */
export type Rect = { left: number; top: number; width: number; height: number }

/** What the viewer needs from the view a portrait flies out of and back to: the tree or the globe. */
export type PortraitSource = {
  rectOf(id: string): Rect | null
  lift(id: string | null): void
  focus(id: string): void
  settle(): void
}

/** The canvas camera: the tree point at the center of the screen, and the zoom. */
export type Camera = { x: number; y: number; scale: number }
