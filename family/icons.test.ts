import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vitest"

it("uses vector icons instead of characters that can render as emoji", () => {
  for (const folder of ["family", "app", "components"]) {
    for (const file of readdirSync(folder, { recursive: true, encoding: "utf8" })) {
      if (!/\.(tsx|css)$/.test(file)) continue
      const path = join(folder, file)
      expect(readFileSync(path, "utf8"), path).not.toMatch(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u20E3]/u)
    }
  }
})
