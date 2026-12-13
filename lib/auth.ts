import { createHmac, timingSafeEqual, createHash } from "node:crypto"

export const SESSION_COOKIE = "family_archive_session"
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30

// Public mode always reads example/. A partial configuration locks the site.
export function isDemo() {
  return !process.env.FAMILY_ARCHIVE_PASSWORD && !process.env.FAMILY_ARCHIVE_SESSION_SECRET
}

export function configured() {
  return !!process.env.FAMILY_ARCHIVE_PASSWORD && (process.env.FAMILY_ARCHIVE_SESSION_SECRET?.length ?? 0) >= 32
}

function equal(a: string, b: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest()
  return timingSafeEqual(hash(a), hash(b))
}

export function passwordMatches(candidate: string) {
  return configured() && equal(candidate, process.env.FAMILY_ARCHIVE_PASSWORD!)
}

function signature(expires: string) {
  return createHmac("sha256", process.env.FAMILY_ARCHIVE_SESSION_SECRET!)
    .update(expires).update("\0").update(process.env.FAMILY_ARCHIVE_PASSWORD!).digest("base64url")
}

export function createSessionToken(now = Date.now()) {
  if (!configured()) throw new Error("Sign-in unavailable")
  const expires = String(now + SESSION_MAX_AGE_SECONDS * 1000)
  return expires + "." + signature(expires)
}

export function signedIn(token?: string, now = Date.now()) {
  if (!token || !configured() || !/^\d{13}\.[A-Za-z0-9_-]{43}$/.test(token)) return false
  const [expires, mac] = token.split(".")
  return Number(expires) > now && equal(signature(expires), mac)
}

export function home(next: unknown) {
  return typeof next === "string" && next.startsWith("/?") ? next : "/"
}
