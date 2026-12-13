import { NextResponse, type NextRequest } from "next/server"
import { SESSION_COOKIE } from "@/lib/auth"

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") && request.headers.get("origin") !== request.nextUrl.origin) return new NextResponse("Forbidden", { status: 403 })
  const response = NextResponse.redirect(new URL("/login", request.url), 303)
  response.cookies.delete(SESSION_COOKIE)
  response.headers.set("Cache-Control", "private, no-store")
  return response
}
