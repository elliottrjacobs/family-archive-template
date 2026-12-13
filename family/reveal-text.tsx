"use client"

import { useLayoutEffect, useRef } from "react"

import { TEXT } from "./data"

/**
 * Text that rises word by word out of clipped wrappers. After layout the
 * words are grouped into the lines they actually wrapped to, and each word is
 * delayed by its line and its place in the line. The line count is published
 * to the parent as `--rl-lines`, so whatever follows can wait for the text.
 */
type Props = {
  text: string
  /** Words set before the text in the foreground colour (the viewer's title). */
  lead?: string
  delayMs: number
  className?: string
}

export function RevealText({ text, lead = "", delayMs, className }: Props) {
  const ref = useRef<HTMLParagraphElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let line = -1
    let top = Number.NaN
    let place = 0
    for (const word of el.querySelectorAll<HTMLElement>(".rl-word")) {
      if (word.offsetTop !== top) {
        top = word.offsetTop
        line += 1
        place = 0
      }
      const inner = word.firstElementChild as HTMLElement
      inner.style.animationDelay = `${delayMs + line * TEXT.lineMs + place * TEXT.wordMs}ms`
      place += 1
    }
    el.parentElement?.style.setProperty("--rl-lines", String(line + 1))
    el.dataset.ready = "true"
  }, [text, lead, delayMs])

  const leadWords = lead ? lead.split(" ") : []

  return (
    <p ref={ref} className={className} aria-label={lead ? `${lead} ${text}` : text}>
      {[...leadWords, ...text.split(" ")].map((word, i) => (
        <span key={i} aria-hidden="true" className={i < leadWords.length ? "text-foreground font-medium" : undefined}>
          <span className="rl-word">
            <span>{word}</span>
          </span>{" "}
        </span>
      ))}
    </p>
  )
}
