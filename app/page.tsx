import { cookies } from "next/headers"
import { redirect } from "next/navigation"

import { FamilyArchive } from "@/family/family-archive"
import { isDemo, signedIn, SESSION_COOKIE } from "@/lib/auth"
import { loadArchive } from "@/lib/content"

export default async function ArchivePage({ searchParams }: PageProps<"/">) {
  const demo = isDemo()
  if (!demo && !signedIn((await cookies()).get(SESSION_COOKIE)?.value)) redirect("/login")
  const query = await searchParams
  const initial = new URLSearchParams()
  for (const key of ["person", "view", "story", "step", "updates"]) {
    const value = query[key]
    if (value) initial.set(key, typeof value === "string" ? value : value[0])
  }
  const { site, ...data } = loadArchive(demo ? "example" : "content")
  return (
    <main className="bg-background fixed inset-0 overflow-hidden">
      <FamilyArchive data={data} initialSearch={initial.toString()} collection={demo ? "example" : "private"} />
      <header className="ft-pill ft-heading absolute top-4 left-4 text-sm">
        {demo ? (
          <h1 className="truncate px-3 py-2 font-medium" title="Fictional family">{site.title}</h1>
        ) : (
          <details className="relative min-w-0">
            <summary className="cursor-pointer truncate px-3 py-2 font-medium"><h1 className="inline">{site.title}</h1></summary>
            <form method="post" action="/api/logout" className="bg-background border-border absolute top-full left-0 mt-3 w-36 rounded-xl border p-1 shadow-lg">
              <button type="submit" className="hover:bg-muted w-full rounded-lg px-3 py-2 text-left">Sign out</button>
            </form>
          </details>
        )}
      </header>
    </main>
  )
}
