#!/usr/bin/env node
/**
 * Turns photos you drop into the repo into the sizes the site shows.
 *
 *   portraits/<person-id>.jpg       → content/media/portraits/<id>.webp (600×750) and thumbs/<id>.webp (280×350)
 *   images/<person-id>/<any>.jpg    → content/media/images/<id>/<name>.webp (up to 1600px) and thumbs/<name>.webp
 *
 * Portraits are cropped to 4:5 around the most interesting part of the photo;
 * crop the original yourself first if it picks the wrong part. Curated images
 * keep their shape. Run `npm run images` after adding or replacing photos, then
 * list each curated image in that person's file (content/people/<id>.md, `images:`).
 * The originals stay on your computer (git ignores portraits/ and images/);
 * web-sized copies in content/media/ are served after sign-in.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import sharp from "sharp"
import { parse } from "yaml"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const people = new Set(readdirSync(path.join(root, "content", "people")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)))
const PHOTO = /\.(jpe?g|png|webp|tiff?|gif|avif)$/i
const slug = (file) =>
  path
    .basename(file, path.extname(file))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

let made = 0
const problems = []
const stale = (source, target) => !existsSync(target) || statSync(target).mtimeMs < statSync(source).mtimeMs

async function write(source, target, resize, dependencies = []) {
  if (![source, ...dependencies].some((dependency) => stale(dependency, target))) return
  mkdirSync(path.dirname(target), { recursive: true })
  await sharp(source).rotate().resize(resize).webp({ quality: 82 }).toFile(target)
  made += 1
}

// Portraits
const portraits = path.join(root, "portraits")
if (existsSync(portraits)) {
  for (const file of readdirSync(portraits)) {
    if (file.startsWith(".") || file.toLowerCase() === "readme.md") continue
    const id = slug(file)
    if (!PHOTO.test(file)) problems.push(`portraits/${file}: not a photo sharp can read (export HEIC as JPEG first)`)
    else if (!people.has(id)) problems.push(`portraits/${file}: no person with id "${id}" (name it after content/people/<id>.md)`)
    else {
      const source = path.join(portraits, file)
      const personFile = path.join(root, "content", "people", `${id}.md`)
      const content = readFileSync(personFile, "utf8")
      const front = parse(/^---\r?\n([\s\S]*?)\r?\n---/.exec(content)?.[1] ?? "")
      // Some historical images include an oval mount or a photographer's mark.
      // Preserve the complete image when the curator requests it.
      const crop = front?.portraitFit === "contain"
        ? { fit: "contain", background: "#eae6df" }
        : { fit: "cover", position: sharp.strategy.attention }
      // A metadata-only fit change must replace previously cropped derivatives.
      await write(source, path.join(root, "content", "media", "portraits", `${id}.webp`), { width: 600, height: 750, ...crop }, [personFile])
      await write(source, path.join(root, "content", "media", "portraits", "thumbs", `${id}.webp`), { width: 280, height: 350, ...crop }, [personFile])
    }
  }
}

// Curated images, one folder per person
const images = path.join(root, "images")
if (existsSync(images)) {
  for (const id of readdirSync(images)) {
    const folder = path.join(images, id)
    if (id.startsWith(".") || !statSync(folder).isDirectory()) continue
    if (!people.has(id)) {
      problems.push(`images/${id}/: no person with that id`)
      continue
    }
    for (const file of readdirSync(folder)) {
      if (file.startsWith(".")) continue
      if (!PHOTO.test(file)) {
        problems.push(`images/${id}/${file}: not a photo sharp can read`)
        continue
      }
      const source = path.join(folder, file)
      await write(source, path.join(root, "content", "media", "images", id, `${slug(file)}.webp`), { width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      await write(source, path.join(root, "content", "media", "images", id, "thumbs", `${slug(file)}.webp`), { width: 480, height: 480, fit: "inside", withoutEnlargement: true })
    }
  }
}

console.log(`${made} file(s) written.`)
if (problems.length) {
  console.error(problems.map((p) => `- ${p}`).join("\n"))
  process.exitCode = 1
}
