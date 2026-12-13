import { randomBytes } from "node:crypto"
import { existsSync, mkdirSync, writeFileSync } from "node:fs"

for (const path of [".env.local", "content"]) {
  if (existsSync(path)) {
    console.error(`Already found ${path}. No changes made. See README.md for manual setup.`)
    process.exit(1)
  }
}

const password = randomBytes(18).toString("base64url")
const secret = randomBytes(32).toString("hex")
const save = (file, text) => writeFileSync(file, text, { mode: 0o600, flag: "wx" })
mkdirSync("content", { mode: 0o700 })
mkdirSync("content/people")
save("content/site.json", JSON.stringify({ title: "Family Archive", root: "home" }, null, 2) + "\n")
save("content/places.json", "{}\n")
save("content/people/home.md", "---\nname: First person\nstatus: possibly-living\nparents: []\n---\n")
save(".env.local", `FAMILY_ARCHIVE_PASSWORD=${password}\nFAMILY_ARCHIVE_SESSION_SECRET=${secret}\n`)
console.log("Created a private archive. Edit content/people/home.md and restart the server.")
console.log("Find your generated password in .env.local. Keep that file private.")
