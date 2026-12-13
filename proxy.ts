import { NextResponse, type NextRequest } from "next/server"

import { isDemo, signedIn, SESSION_COOKIE } from "@/lib/auth"

const open = new Set(["/login", "/api/auth", "/api/logout", "/robots.txt"])
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, noarchive" }

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (open.has(pathname)) return NextResponse.next({ headers })
  const session = signedIn(request.cookies.get(SESSION_COOKIE)?.value)
  if (pathname === "/") {
    if (isDemo() || session) return NextResponse.next({ headers })
    const login = new URL("/login", request.url)
    login.searchParams.set("next", pathname + search)
    return NextResponse.redirect(login, { headers })
  }
  if (session && /^\/(media|records)\//.test(pathname)) return NextResponse.next({ headers })
  return new NextResponse("Not found", { status: 404, headers })
}

export const config = { matcher: ["/((?!_next/static|favicon.ico|icon.svg).*)"] }
