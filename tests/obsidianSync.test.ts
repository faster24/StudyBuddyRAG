import assert from "node:assert/strict"
import { test } from "node:test"
import type { JSONContent } from "@tiptap/core"

import type { Base, Remote } from "../obsidian-plugin/src/plan.ts"
import { safeName } from "../obsidian-plugin/src/plan.ts"
import { ApiError, hashOf, NeedsApproval, sync, type Api, type RemotePage, type Saved, type Vault } from "../obsidian-plugin/src/sync.ts"
import { noteToPage, pageToNote } from "../src/lib/noteFormat.ts"

type Page = RemotePage & { trashed: boolean }

/** The server's rules, as in apps/obsidian/sync.py and apps/notebook/service.py. */
class Server {
    pages = new Map<string, Page>()
    records = new Map<string, Base>()
    next = 1
    limit = 500
    live = (id: string | null) => (id && this.pages.has(id) && !this.pages.get(id)!.trashed ? this.pages.get(id)! : null)
    add(title: string, text = "", parent_id: string | null = null): string {
        if (this.pages.size >= this.limit) throw new ApiError(409, "This workspace is full.")
        const id = `page_${String(this.next++).padStart(4, "0")}`
        this.pages.set(id, { id, title, parent_id, version: 1, content: noteToPage(text).content, properties: "", read_only_reason: null, trashed: false })
        return id
    }
    edit(id: string, change: { title?: string; text?: string }) {
        const page = this.live(id)!
        if (page.read_only_reason) return
        Object.assign(page, { title: change.title ?? page.title, version: page.version + 1 },
            change.text !== undefined && { content: noteToPage(change.text).content })
    }
    above(id: string | null): string[] {
        const out: string[] = []
        for (let p = this.live(id); p; p = this.live(p.parent_id)) out.push(p.id)
        return out
    }
    move(id: string, parent: string | null) {
        if (parent) {
            if (!this.live(parent)) throw new ApiError(400, "That parent page isn't available.")
            if (this.above(parent).includes(id)) throw new ApiError(400, "A page can't be moved inside itself.")
            const height = Math.max(1, ...[...this.pages.values()].filter((p) => !p.trashed).map((p) => this.above(p.id).indexOf(id) + 1))
            if (this.above(parent).length + height > 5) throw new ApiError(400, "Pages can be nested up to 5 levels.")
        }
        this.live(id)!.parent_id = parent
    }
    trash(id: string) {
        const page = this.pages.get(id)!
        for (const p of this.pages.values()) if (!p.trashed && p.parent_id === id) p.parent_id = page.parent_id
        page.trashed = true
    }
    text = (id: string) => pageToNote(this.pages.get(id)!.content).trim()
    find = (title: string) => [...this.pages.values()].find((p) => p.title === title && !p.trashed)!
    /** Title paths of the live pages. */
    tree = () => [...this.pages.values()].filter((p) => !p.trashed)
        .map((p) => this.above(p.id).reverse().map((i) => this.pages.get(i)!.title).join("/")).sort()

    api(before: (call: string) => void = () => {}): Api {
        const has = (id: string) => {
            if (!this.pages.has(id)) throw new ApiError(404, "Page not found.")
            return this.pages.get(id)!
        }
        const current = (id: string, version: number) => {
            const page = has(id)
            if (page.trashed || page.version !== version) throw new ApiError(409, "Changed somewhere else.")
            return page
        }
        const save = (id: string, base: Base): Saved => {
            this.records.set(id, base)
            return { id, ...base }
        }
        const calls: Api = {
            state: async () => [
                ...[...this.pages.values()].map((p): Remote => ({
                    id: p.id, record: this.records.get(p.id) ?? null,
                    page: { title: p.title, parent_id: p.parent_id, version: p.version, trashed: p.trashed, empty: !this.text(p.id) },
                })),
                ...[...this.records].filter(([id]) => !this.pages.has(id)).map(([id, record]) => ({ id, page: null, record })),
            ],
            read: async (id) => structuredClone(has(id)),
            create: async (n) => {
                if (n.parent_id && (!this.live(n.parent_id) || this.above(n.parent_id).length > 4)) throw new ApiError(400, "No such place.")
                const id = this.add(n.title, "", n.parent_id)
                Object.assign(this.pages.get(id)!, { content: n.content ?? { type: "doc", content: [{ type: "paragraph" }] }, properties: n.properties, read_only_reason: n.read_only_reason })
                return save(id, { path: n.path, hash: n.file_hash, version: 1, title: n.title, parent_id: n.parent_id })
            },
            write: async (id, n) => {
                const page = current(id, n.base_version)
                if (n.parent_id !== page.parent_id) this.move(id, n.parent_id)
                if (n.content || n.title !== page.title) page.version++
                page.title = n.title
                if (n.content) Object.assign(page, { content: n.content, read_only_reason: n.read_only_reason })
                if (n.properties !== null) page.properties = n.properties
                return save(id, { path: n.path, hash: n.file_hash, version: page.version, title: page.title, parent_id: page.parent_id })
            },
            confirm: async (id, n) => {
                has(id)
                return save(id, { path: n.path, hash: n.file_hash, version: n.version, title: n.title, parent_id: n.parent_id })
            },
            trash: async (id, version) => {
                if (has(id).version !== version) throw new ApiError(409, "Changed somewhere else.")
                this.trash(id)
                this.records.delete(id)
            },
            empty: async (id, version) => {
                const page = current(id, version)
                const copy = this.add(page.title)
                Object.assign(this.pages.get(copy)!, { content: page.content, trashed: true })
                Object.assign(page, { version: version + 1, content: { type: "doc", content: [{ type: "paragraph" }] } as JSONContent, read_only_reason: null })
                return save(id, { ...this.records.get(id)!, hash: null, version: version + 1, title: page.title, parent_id: page.parent_id })
            },
            restore: async (id) => {
                const page = has(id)
                page.trashed = false
                const parent = page.parent_id
                page.parent_id = null
                try { this.move(id, parent) } catch { /* top level */ }
            },
            forget: async (id) => void this.records.delete(id),
        }
        return Object.fromEntries(Object.entries(calls).map(([name, call]) => [name, async (...args: unknown[]) => {
            before(name)
            return (call as (...a: unknown[]) => unknown)(...args)
        }])) as Api
    }
}

class Disk implements Vault {
    notes = new Map<string, string>()
    folders = new Set<string>()
    trashed: string[] = []
    gone = false
    put(path: string, text: string) {
        for (let i = path.indexOf("/"); i > 0; i = path.indexOf("/", i + 1)) this.folders.add(path.slice(0, i))
        this.notes.set(path, text)
    }
    async list() {
        if (this.gone) throw new Error("The linked folder isn't there.")
        return { notes: new Map(await Promise.all([...this.notes].map(async ([p, t]) => [p, await hashOf(t)] as const))), folders: new Set(this.folders) }
    }
    read = async (path: string) => this.notes.get(path) ?? null
    async create(path: string, text: string) {
        assert.ok(!this.notes.has(path), `would overwrite ${path}`)
        this.put(path, text)
    }
    async replace(path: string, was: string, text: string) {
        if (this.notes.get(path) !== was) return false
        this.notes.set(path, text)
        return true
    }
    async rename(from: string, to: string) {
        const inside = (p: string) => p === from || p.startsWith(`${from}/`)
        const at = (p: string) => to + p.slice(from.length)
        const notes = [...this.notes].filter(([p]) => inside(p))
        const folders = [...this.folders].filter(inside)
        for (const [p] of notes) this.notes.delete(p)
        for (const p of folders) this.folders.delete(p)
        for (const [p, text] of notes) {
            assert.ok(!this.notes.has(at(p)), `would overwrite ${at(p)}`)
            this.put(at(p), text)
        }
        for (const p of [...folders.map(at), ...(to.includes("/") ? [to.slice(0, to.lastIndexOf("/"))] : [])]) await this.createFolder(p)
    }
    async trash(path: string) {
        this.trashed.push(this.notes.get(path)!)
        this.notes.delete(path)
    }
    createFolder = async (path: string) => void (this.put(`${path}/x`, ""), this.notes.delete(`${path}/x`))
    async removeFolderIfEmpty(path: string) {
        if (![...this.notes.keys(), ...this.folders].some((p) => p.startsWith(`${path}/`))) this.folders.delete(path)
    }
    removeFolder(path: string) {
        for (const p of [...this.notes.keys()]) if (p.startsWith(`${path}/`)) this.notes.delete(p)
        for (const p of [...this.folders]) if (p === path || p.startsWith(`${path}/`)) this.folders.delete(p)
    }
}

const setup = (files: Record<string, string> = {}) => {
    const [disk, server] = [new Disk(), new Server()]
    for (const [path, text] of Object.entries(files)) disk.put(path, text)
    const local = new Map<string, Base>()
    const moves = new Map<string, string>()
    const run = (extra: Partial<Parameters<typeof sync>[0]> = {}) =>
        sync({ vault: disk, api: server.api(), local, moves, ignored: () => false, ...extra })
    return { disk, server, local, moves, run }
}
const quiet = async (s: ReturnType<typeof setup>) => {
    const changes: string[] = []
    await s.run({ api: s.server.api((call) => { if (call !== "state") changes.push(call) }) })
    assert.deepEqual(changes, [], "a second sync should have nothing to do")
}

test("first sync: folders become parents, pages become notes, same names pair up", async () => {
    const s = setup({ "Bio": "about", "Bio/Cells": "cells", "Chem/Acids/pH": "ph", "Same": "one text", "Both": "from obsidian" })
    s.server.add("Same", "one text")
    s.server.add("Both", "from studybuddy")
    const parent = s.server.add("A/B: c?")
    s.server.add("Child", "child", parent)
    assert.deepEqual(await s.run(), [])
    assert.deepEqual(s.server.tree(), ["A/B: c?", "A/B: c?/Child", "Bio", "Bio/Cells", "Both", "Both (StudyBuddy copy)", "Chem", "Chem/Acids", "Chem/Acids/pH", "Same"])
    assert.equal(s.disk.notes.get("A-B- c-/Child"), "child\n")
    assert.equal(s.disk.notes.get("Both"), "from obsidian")
    assert.equal(s.disk.notes.get("Both (StudyBuddy copy)"), "from studybuddy\n")
    assert.equal(s.disk.notes.has("Chem"), false)
    await quiet(s)
})

test("a change on one side is copied; syncing alone never rewrites a note", async () => {
    const s = setup({ A: "---\nx: 1\n---\n* odd   bullets\n", B: "b" })
    await s.run()
    assert.equal(s.disk.notes.get("A"), "---\nx: 1\n---\n* odd   bullets\n")
    s.disk.put("B", "b2")
    s.server.edit(s.server.find("A").id, { text: "new text" })
    await s.run()
    assert.equal(s.disk.notes.get("A"), "---\nx: 1\n---\nnew text\n")
    assert.equal(s.server.text(s.server.find("B").id), "b2")
    await quiet(s)
})

test("changed on both sides: both are kept", async () => {
    const s = setup({ A: "a" })
    await s.run()
    s.disk.put("A", "mine")
    s.server.edit(s.server.find("A").id, { text: "theirs" })
    await s.run()
    assert.deepEqual([...s.disk.notes], [["A", "mine"], ["A (StudyBuddy copy)", "theirs\n"]])
    assert.deepEqual(s.server.tree(), ["A", "A (StudyBuddy copy)"])
    await quiet(s)
})

test("deleted on one side: trashed on the other, unless it was changed there", async () => {
    const s = setup({ A: "a", B: "b", C: "c", D: "d", E: "e" })
    await s.run()
    const id = (t: string) => s.server.find(t).id
    const [a, b, c, d] = ["A", "B", "C", "D"].map(id)
    s.disk.notes.delete("A")
    s.disk.notes.delete("B")
    s.server.edit(b, { text: "b2" })
    s.server.trash(c)
    s.server.trash(d)
    s.disk.put("D", "d2")
    await s.run()
    assert.equal(s.server.pages.get(a)!.trashed, true)
    assert.equal(s.disk.notes.get("B"), "b2\n")
    assert.deepEqual(s.disk.trashed, ["c"])
    assert.equal(s.server.pages.get(d)!.trashed, false)
    assert.equal(s.server.text(d), "d2")
    await quiet(s)
})

test("connecting the same folder again makes no copies, and changes no file", async () => {
    const files = { A: "* a\n", Pic: "![x](https://a.example/i.png) text", "Bio/Cells": "cells" }
    const s = setup(files)
    await s.run()
    s.local.clear()
    s.server.records.clear()
    await s.run()
    assert.deepEqual(Object.fromEntries(s.disk.notes), files)
    assert.deepEqual(s.server.tree(), ["A", "Bio", "Bio/Cells", "Pic"])
    assert.equal(s.server.find("Pic").read_only_reason, "It has images.")
    await quiet(s)
})

test("moved and renamed, on each side and while Obsidian was closed", async () => {
    const s = setup({ "Bio/Cells": "cells", "Bio/Genes": "genes", "Chem/pH": "ph", "Loose": "loose" })
    await s.run()
    const cells = s.server.find("Cells").id
    s.disk.notes.delete("Bio/Cells")
    s.disk.put("Chem/The cell", "cells")
    s.server.edit(s.server.find("Bio").id, { title: "Biology" })
    s.server.move(s.server.find("Loose").id, s.server.find("Bio")?.id ?? s.server.find("Biology").id)
    await s.run()
    assert.equal(s.server.find("The cell").id, cells)
    assert.deepEqual(s.server.tree(), ["Biology", "Biology/Genes", "Biology/Loose", "Chem", "Chem/The cell", "Chem/pH"])
    assert.deepEqual([...s.disk.notes.keys()].sort(), ["Biology/Genes", "Biology/Loose", "Chem/The cell", "Chem/pH"])
    await quiet(s)
})

test("a rename and an edit together stay one page when Obsidian saw the rename", async () => {
    const s = setup({ A: "a", B: "b" })
    await s.run()
    const id = s.server.find("A").id
    s.disk.notes.delete("A")
    s.disk.put("Z", "changed")
    s.disk.put("A", "a new note in its place")
    s.moves.set("A", "Z")
    await s.run()
    assert.equal(s.server.find("Z").id, id)
    assert.equal(s.server.text(id), "changed")
    assert.deepEqual(s.server.tree(), ["A", "B", "Z"])
    await quiet(s)
})

test("a page trashed with pages inside: they move up in Obsidian too", async () => {
    const s = setup({ "Bio/Cells": "cells", "Chem": "chem", "Chem/pH": "ph", "Other": "x" })
    await s.run()
    s.server.trash(s.server.find("Bio").id)
    s.server.trash(s.server.find("Chem").id)
    await s.run()
    assert.deepEqual([...s.disk.notes.keys()].sort(), ["Cells", "Other", "pH"])
    assert.deepEqual([...s.disk.folders], [])
    assert.deepEqual(s.server.tree(), ["Cells", "Other", "pH"])
    await quiet(s)
})

test("a folder's note deleted, its folder kept: the text is in Trash and the pages inside stay put", async () => {
    const s = setup({ "Bio": "about", "Bio/Cells": "cells", "Other": "x" })
    await s.run()
    s.disk.notes.delete("Bio")
    await s.run()
    assert.deepEqual(s.server.tree(), ["Bio", "Bio/Cells", "Other"])
    assert.equal(s.server.text(s.server.find("Bio").id), "")
    assert.ok([...s.server.pages.values()].some((p) => p.trashed && pageToNote(p.content) === "about\n"))
    await quiet(s)
    s.server.edit(s.server.find("Bio").id, { text: "again" })
    await s.run()
    assert.equal(s.disk.notes.get("Bio"), "again\n")
})

test("a vanished folder or many deletions stop the sync until the student agrees", async () => {
    const s = setup(Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`N${i}`, `text ${i}`])))
    await s.run()
    s.disk.gone = true
    await assert.rejects(s.run(), /isn't there/)
    s.disk.gone = false
    for (let i = 0; i < 11; i++) s.disk.notes.delete(`N${i}`)
    await assert.rejects(s.run(), NeedsApproval)
    assert.equal(s.server.tree().length, 30)
    await s.run({ approved: true })
    assert.equal(s.server.tree().length, 19)

    const small = setup({ A: "a", B: "b" })
    await small.run()
    small.disk.notes.clear()
    await assert.rejects(small.run(), NeedsApproval)
})

test("a second computer with old copies takes the new text instead of undoing it", async () => {
    const s = setup({ A: "v1", B: "b", C: "c", D: "d" })
    await s.run()
    const other = { ...s, disk: new Disk(), local: new Map(s.local), moves: new Map<string, string>() }
    for (const [p, t] of s.disk.notes) other.disk.put(p, t)
    other.run = (extra = {}) => sync({ vault: other.disk, api: s.server.api(), local: other.local, moves: other.moves, ignored: () => false, ...extra })
    s.disk.put("A", "v2")
    s.disk.notes.delete("B")
    s.disk.notes.delete("C")
    s.disk.put("Sub/C", "c")
    await s.run()
    await other.run()
    assert.deepEqual([...other.disk.notes].sort(), [["A", "v2\n"], ["D", "d"], ["Sub/C", "c"]])
    assert.deepEqual(other.disk.trashed, ["b"])
    await quiet(other)

    // A third one, new, with nothing yet: it gets everything and deletes nothing
    const third = new Disk()
    await sync({ vault: third, api: s.server.api(), local: new Map(), moves: new Map(), ignored: () => false })
    assert.deepEqual([...third.notes.keys()].sort(), ["A", "D", "Sub/C"])
    assert.deepEqual(s.server.tree(), ["A", "D", "Sub", "Sub/C"])
})

test("notes the notebook can't take are listed, and the rest still sync", async () => {
    const s = setup({ "1/2/3/4/5": "ok", "1/2/3/4/5/6": "deep", "A": "a", "Pic": "![x](https://a.example/i.png)" })
    const problems = await s.run()
    assert.deepEqual(problems.map((p) => p.path), ["1/2/3/4/5/6"])
    assert.equal(s.server.find("Pic").read_only_reason, "It has images.")
    s.server.limit = s.server.pages.size + 1
    s.disk.put("New/One", "1")
    s.disk.put("Z", "z")
    assert.deepEqual((await s.run()).map((p) => p.path).sort(), ["1/2/3/4/5/6", "New/One", "Z"])
    s.server.limit = 500
    await s.run()
    assert.ok(s.server.find("One") && s.server.find("Z"))
})

test("names: unsafe characters, duplicates and capitals", async () => {
    assert.deepEqual(["a/b", "..", " .x. ", "CON", "", "a[b]#c"].map(safeName), ["a-b", "Untitled", "x", "CON-", "Untitled", "a-b--c"])
    assert.ok(new TextEncoder().encode(safeName("က".repeat(200))).length <= 200)
    const s = setup({ note: "file" })
    for (const title of ["Note", "Dup", "Dup", ""]) s.server.add(title, `${title}!`)
    await s.run()
    assert.deepEqual([...s.disk.notes.keys()].sort(), ["Dup", "Dup 2", "Note 2", "Untitled", "note"])
    assert.deepEqual(s.server.tree(), ["", "Dup", "Dup", "Note", "note"])
    await quiet(s)
})

test("an excluded folder is never written to", async () => {
    const s = setup({ A: "a" })
    s.server.add("Private", "p")
    const problems = await s.run({ ignored: (p) => p === "Private" || p.startsWith("Private/") })
    assert.equal(s.disk.notes.has("Private"), false)
    assert.equal(problems.length, 1)
})

// --- Random edits (more of them: SEEDS=1-1000 node --test tests/obsidianSync.test.ts) ------------------------------------------------------------------

const random = (seed: number) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
}

test("random edits on both sides, with interruptions: no text is ever lost, and both sides end the same", async () => {
    const [first, last] = (process.env.SEEDS ?? "1-40").split("-").map(Number)
    for (let seed = first; seed <= last; seed++) {
        const next = random(seed)
        const pick = <T,>(list: T[]) => list[Math.floor(next() * list.length)]
        const s = setup()
        let n = 0
        const written = new Set<string>()
        const replaced = new Set<string>() // the student's own later edits replaced these
        const fresh = () => {
            const text = `text${++n}`
            written.add(text)
            return text
        }
        const names = ["A", "B", "C", "D", "a", "x/y"]
        const log: string[] = []
        const change = async () => {
            const paths = [...s.disk.notes.keys()]
            const pages = [...s.server.pages.values()].filter((p) => !p.trashed)
            const kind = Math.floor(next() * 10)
            const [path, page] = [pick(paths), pick(pages)]
            const free = () => {
                const parent = next() < 0.5 && paths.length ? (next() < 0.5 ? pick(paths) : pick([...s.disk.folders, ""])) : ""
                const at = parent ? `${parent}/${pick(names.slice(0, 5))}` : pick(names.slice(0, 5))
                return s.disk.notes.has(at) || s.disk.folders.has(at) || at.split("/").length > 5 ? null : at
            }
            log.push(`${kind} ${path} ${page?.id}:${page?.title}`)
            if (kind <= 1) {
                const at = free()
                if (at) s.disk.put(at, fresh())
            } else if (kind === 2 && path) {
                replaced.add(s.disk.notes.get(path)!.trim())
                s.disk.put(path, fresh())
            } else if (kind === 3 && path) {
                s.disk.trashed.push(s.disk.notes.get(path)!)
                s.disk.notes.delete(path)
            } else if (kind === 4 && path) {
                const to = free()
                if (to && !to.startsWith(`${path}/`)) {
                    const inside = [...s.disk.notes.keys(), ...s.disk.folders].filter((p) => p === path || p.startsWith(`${path}/`))
                    await s.disk.rename(path, to)
                    if (next() < 0.5) for (const p of inside) s.moves.set(p, to + p.slice(path.length))
                }
            } else if (kind === 5) {
                s.server.add(pick(names), fresh(), next() < 0.5 && page && s.server.above(page.id).length < 5 ? page.id : null)
            } else if (kind === 6 && page) {
                replaced.add(s.server.text(page.id))
                s.server.edit(page.id, { text: fresh() })
            } else if (kind === 7 && page) {
                s.server.edit(page.id, { title: pick(names) })
            } else if (kind === 8 && page) {
                try { s.server.move(page.id, next() < 0.4 ? null : pick(pages).id) } catch { /* not allowed */ }
            } else if (kind === 9 && page) {
                s.server.trash(page.id)
                if (next() < 0.3) {
                    s.server.pages.delete(page.id)
                    replaced.add("*")
                }
            }
        }
        try {
            for (let step = 0; step < 6; step++) {
                for (let k = 0; k < 4; k++) await change()
                // Sometimes the connection drops part-way, or the student types during the sync
                let calls = Math.floor(next() * 12)
                const drops = next() < 0.4
                const api = s.server.api(() => { if (drops && calls-- === 0) throw new Error("offline") })
                await s.run({ api, approved: true }).catch((e: Error) => { if (e.message !== "offline") throw e })
            }
            await s.run({ approved: true })
            await quiet(s)

            const alive = [...s.disk.notes.values()].map((t) => t.trim())
            const pages = [...s.server.pages.values()]
            const kept = new Set([...alive, ...s.disk.trashed.map((t) => t.trim()), ...pages.map((p) => pageToNote(p.content).trim())])
            for (const text of written) assert.ok(kept.has(text) || replaced.has(text) || replaced.has("*"), `${text} was lost`)
            const live = pages.filter((p) => !p.trashed).map((p) => pageToNote(p.content).trim()).filter(Boolean)
            assert.deepEqual(alive.filter(Boolean).sort(), live.sort())
            // One page for each note, folder above a note, and folder that is a page
            const places = new Set([...s.disk.notes.keys(), ...[...s.local.values()].map((b) => b.path)])
            for (const path of [...places]) for (let i = path.indexOf("/"); i > 0; i = path.indexOf("/", i + 1)) places.add(path.slice(0, i))
            assert.equal(s.server.tree().length, places.size)
        } catch (error) {
            console.log(`seed ${seed}\n${log.join("\n")}\n${[...s.disk.notes].join(" | ")}\n${s.server.tree().join(" | ")}`)
            throw error
        }
    }
})
