import { readFile } from "node:fs/promises"
import path from "node:path"
import { cookies } from "next/headers"

import { SESSION_COOKIE, signedIn } from "@/lib/auth"

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const file = (await params).path.join("/")
  const missing = () => new Response("Not found", { status: 404 })
  if (!signedIn((await cookies()).get(SESSION_COOKIE)?.value)) return missing()
  if (!/^(portraits|images\/[a-z0-9-]+)\/(thumbs\/)?[a-z0-9-]+\.webp$/.test(file)) return missing()
  const bytes = await readFile(path.join(process.cwd(), "content", "media", file)).catch(() => null)
  return bytes ? new Response(bytes, { headers: {
    "Content-Type": "image/webp",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } }) : missing()
}
