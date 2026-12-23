// How many notes in a vault could be edited in the notebook without loss. Only reads; prints counts and reasons, no text.
// node scripts/check-vault.ts "<vault folder>" [--names]
import { readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"

import { noteToPage, pageToNote } from "../src/lib/noteFormat.ts"

const [root, names] = process.argv.slice(2)
const notes = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && f.name.endsWith(".md"))
    .map((f) => relative(root, join(f.parentPath, f.name)))
    .filter((path) => !path.split("/").some((part) => part.startsWith(".")))

const reasons = new Map<string, string[]>()
let same = 0
let unstable = 0
for (const path of notes) {
    const text = readFileSync(join(root, path), "utf8")
    const page = noteToPage(text)
    if (page.lost) {
        reasons.set(page.lost, [...(reasons.get(page.lost) ?? []), path])
        continue
    }
    const back = pageToNote(page.content, page.properties)
    if (back.trim() === text.trim()) same++
    const again = noteToPage(back)
    if (again.lost || pageToNote(again.content, again.properties) !== back) unstable++
}
const locked = [...reasons.values()].flat().length
console.log(`${notes.length} notes: ${notes.length - locked} editable (${same} come back letter for letter), ${locked} read-only`)
console.log(`${unstable} editable notes that would keep changing (should be 0)`)
for (const [reason, paths] of reasons) console.log(`  ${paths.length}: ${reason}${names ? `\n    ${paths.join("\n    ")}` : ""}`)
