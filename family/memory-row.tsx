/* eslint-disable @next/next/no-img-element -- small fixed thumbnails */
import { memoryThumb } from "./data"
import type { Memory } from "./types"

type Props = { memories: Memory[]; onOpen: (id: string) => void }

const KIND = { photo: "Photo", letter: "Letter", recipe: "Recipe" }

/** A person's memories in the viewer: photos as prints, letters and recipes as paper. */
export function MemoryRow({ memories, onOpen }: Props) {
  return (
    <section className="xv-after mt-7">
      <h2 className="text-muted-foreground text-sm">Memories</h2>
      <ul className="fm-row mt-2">
        {memories.map((memory) => (
          <li key={memory.id}>
            <button type="button" className="fm-thumb" onClick={() => onOpen(memory.id)} aria-label={`${KIND[memory.kind]}: ${memory.title}, ${memory.year}`}>
              {memory.kind === "photo" ? (
                <img src={memoryThumb(memory.id)} alt="" className="fm-thumb-photo" draggable={false} />
              ) : (
                <span className="fm-thumb-paper" data-kind={memory.kind}>
                  <span className="fm-thumb-lines" />
                </span>
              )}
              <span className="mt-1.5 block truncate text-left text-xs">{memory.title}</span>
              <span className="text-muted-foreground block text-left text-xs">
                {KIND[memory.kind]}, {memory.year}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
