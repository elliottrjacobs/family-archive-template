import { readFile } from "node:fs/promises"
import path from "node:path"
import { cookies } from "next/headers"

import { loadArchive } from "@/lib/content"
import { SESSION_COOKIE, signedIn } from "@/lib/auth"

// Check the session again on direct downloads.
// Only explicitly curated files may be read; private archive paths never leave the server.
export async function GET(_request: Request, { params }: { params: Promise<{ person: string; file: string }> }) {
  const { person, file } = await params
  if (!/^[a-z0-9-]+$/.test(person) || !/^[a-z0-9-]+\.(jpg|png|webp|pdf)$/.test(file)) {
    return new Response("Not found", { status: 404 })
  }
  const url = `/records/${person}/${file}`
  if (!signedIn((await cookies()).get(SESSION_COOKIE)?.value)) return new Response("Not found", { status: 404 })
  const approved = loadArchive("content").family.people.some((p) => p.status === "deceased" && p.sources?.some((source) => source.documents?.some((document) => document.url === url)))
  if (!approved) return new Response("Not found", { status: 404 })
  const bytes = await readFile(path.join(process.cwd(), "content", "records", person, file))
  const types: Record<string, string> = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf" }
  return new Response(bytes, { headers: {
    "Content-Type": types[path.extname(file)],
    "Content-Disposition": `inline; filename="${file}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, noarchive",
  } })
}
