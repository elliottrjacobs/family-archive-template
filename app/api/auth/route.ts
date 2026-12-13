import { NextResponse, type NextRequest } from "next/server"

import { createSessionToken, home, passwordMatches, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/lib/auth"

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") && request.headers.get("origin") !== request.nextUrl.origin) return new NextResponse("Forbidden", { status: 403 })
  const form = await request.formData().catch(() => null)
  const password = String(form?.get("password") ?? "")
  const next = home(form?.get("next"))
  if (password.length > 256 || !passwordMatches(password)) {
    await new Promise((resolve) => setTimeout(resolve, 600))
    const back = new URL("/login", request.url)
    back.searchParams.set("error", "1")
    back.searchParams.set("next", next)
    return NextResponse.redirect(back, 303)
  }
  const response = NextResponse.redirect(new URL(next, request.url), 303)
  response.headers.set("Cache-Control", "private, no-store")
  response.cookies.set(SESSION_COOKIE, createSessionToken(), { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: SESSION_MAX_AGE_SECONDS })
  return response
}
