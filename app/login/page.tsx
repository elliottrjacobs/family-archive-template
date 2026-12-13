import type { Metadata } from "next"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { configured, home, isDemo } from "@/lib/auth"
import { redirect } from "next/navigation"

export const metadata: Metadata = { title: "Sign in" }

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams
  if (isDemo()) redirect("/")
  const next = home(params.next)
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-4 py-12">
      <h1 className="mb-2 text-lg font-medium">Family Archive</h1>
      <p className="mb-6 text-sm text-muted-foreground">Enter your family’s password to open its tree.</p>
      {!configured() ? <p className="text-sm text-muted-foreground">Sign-in is temporarily unavailable.</p> : (
        <form method="post" action="/api/auth" className="flex flex-col gap-3">
          <input type="hidden" name="next" value={next} />
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete="current-password" autoFocus required maxLength={256} aria-invalid={params.error === "1" || undefined} />
          {params.error === "1" && <p className="text-sm text-destructive" role="alert">That password wasn’t recognized.</p>}
          <Button type="submit" className="mt-1">Open family tree</Button>
        </form>
      )}
    </main>
  )
}
