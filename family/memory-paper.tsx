/* eslint-disable @next/next/no-img-element -- full-size photo, sized by CSS */
import { memoryImage } from "./data"
import type { LetterMemory, Memory, PhotoMemory, RecipeMemory } from "./types"

/** A photo as a print with a white border. */
function Photo({ memory }: { memory: PhotoMemory }) {
  return (
    <figure className="fm-print" data-painting={memory.painting || undefined}>
      <img src={memoryImage(memory.id)} alt={memory.title} draggable={false} />
    </figure>
  )
}

/** A letter on writing paper, or a postcard. */
function Letter({ memory }: { memory: LetterMemory }) {
  return (
    <article className="fm-paper fm-letter" data-postcard={memory.postcard || undefined}>
      <p className="fm-dateline">
        {memory.place.split(",")[0]}, {memory.year}
      </p>
      <p className="fm-salutation">{memory.to},</p>
      {memory.body.map((paragraph, i) => (
        <p key={i}>{paragraph}</p>
      ))}
      <p className="fm-sign">{memory.sign}</p>
      {memory.translated && <p className="fm-note">Translated from the German.</p>}
    </article>
  )
}

/** A recipe on an index card. */
function Recipe({ memory }: { memory: RecipeMemory }) {
  return (
    <article className="fm-paper fm-recipe">
      <h3 className="fm-recipe-title">{memory.title}</h3>
      <ul className="fm-ingredients">
        {memory.ingredients.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <ol className="fm-method">
        {memory.method.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </article>
  )
}

/** The memory itself: a print, a letter or a recipe card. Paper colours are the subject (family-archive.css). */
export function MemoryPaper({ memory }: { memory: Memory }) {
  if (memory.kind === "photo") return <Photo memory={memory} />
  if (memory.kind === "letter") return <Letter memory={memory} />
  return <Recipe memory={memory} />
}
