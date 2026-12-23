// Decides what a sync does next. No Obsidian and no network here, so tests can try every case.
//
// A path is where a note is in the linked folder, without ".md". A folder and the note beside it with the same name
// share a path and are one page. `Base` is how a note and its page looked when they last matched.
export type Base = { path: string; hash: string | null; version: number; title: string; parent_id: string | null }
export type PageInfo = { title: string; parent_id: string | null; version: number; trashed: boolean; empty: boolean }
export type Remote = { id: string; page: PageInfo | null; record: Base | null }

export type Input = {
    notes: Map<string, string> // path to hash
    folders: Set<string>
    pages: Remote[]
    local: Map<string, Base> // what this computer last saw, by page id
    moves: Map<string, string> // renames seen while Obsidian was open: old path to new
    skip: Set<string> // page ids and paths that failed in this sync
    ignored: (path: string) => boolean
}

export type Action =
    | { type: "forget" | "restorePage"; id: string; path: string }
    | { type: "trashPage" | "emptyPage"; id: string; path: string; version: number }
    | { type: "removeNote"; id: string; path: string; hash: string | null }
    | { type: "createPage"; path: string }
    | { type: "match"; id: string; path: string }
    | { type: "placePage"; id: string; path: string; title: string; page: PageInfo; base: Base }
    | { type: "createNote"; id: string; path: string }
    | { type: "renameNote"; id: string; from: string; path: string; page: PageInfo; base: Base; cleanup: string | null }
    | { type: "push" | "conflict"; id: string; path: string; version: number }
    | { type: "pull"; id: string; path: string; hash: string | null }

export type Problem = { path: string; reason: string }
export type Plan = { actions: Action[]; problems: Problem[]; removals: number; tracked: number }

export const MAX_LEVELS = 5
const EMPTY_HASH = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"

export const parentOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/")))
export const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1)
export const join = (parent: string, name: string) => (parent ? `${parent}/${name}` : name)
const depth = (path: string) => path.split("/").length
const isUnder = (path: string, folder: string) => path.startsWith(`${folder}/`)
const byDepth = (a: string, b: string) => depth(a) - depth(b) || (a < b ? -1 : 1)

/** A title as a file name that works on every system. */
export function safeName(title: string): string {
    // [ ] # ^ | would break links to the note in Obsidian
    // eslint-disable-next-line no-control-regex
    let name = title.replace(/[\\/:*?"<>|#^[\]\u0000-\u001f]/g, "-").replace(/^[.\s]+|[.\s]+$/g, "")
    // Most systems allow 255 bytes; this leaves room for " (StudyBuddy copy) 2.md"
    while (new TextEncoder().encode(name).length > 200) name = [...name].slice(0, -1).join("").trimEnd()
    return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name) ? `${name}-` : name || "Untitled"
}

/** `path`, or with a number behind it if that's taken. Capitals don't count: "a" and "A" are one file on many computers. */
export function freePath(path: string, taken: Set<string>): string {
    let free = path
    for (let n = 2; taken.has(free.toLowerCase()); n++) free = `${path} ${n}`
    return free
}

type Page = { id: string; page: PageInfo | null; base: Base | null; fresh: boolean; file: string | null }

// Where each known note is now: in place, renamed while we watched, or elsewhere with the same text
function locate(pages: Page[], entries: Map<string, string | null>, moves: Map<string, string>): void {
    const loose = new Set(entries.keys())
    const missing: Page[] = []
    // A rename seen wins over a new note that took the old name
    for (const p of pages) {
        if (!p.base) continue
        let to = p.base.path
        for (let hops = 0; moves.has(to) && hops < 50; hops++) to = moves.get(to)!
        if (to !== p.base.path && loose.delete(to)) p.file = to
    }
    for (const p of pages) {
        if (!p.base || p.file !== null) continue
        if (loose.delete(p.base.path)) p.file = p.base.path
        else if (p.base.hash) missing.push(p)
    }
    const sameText = new Map<string, string[]>()
    for (const path of loose) {
        const hash = entries.get(path)
        if (hash) sameText.set(hash, [...(sameText.get(hash) ?? []), path])
    }
    for (const p of missing) {
        const { path, hash } = p.base!
        const found = (sameText.get(hash!) ?? []).filter((at) => loose.has(at))
        const named = found.filter((at) => nameOf(at) === nameOf(path))
        const alone = missing.filter((m) => m.base!.hash === hash).length === 1
        const to = named.length === 1 ? named[0] : found.length === 1 && alone && hash !== EMPTY_HASH ? found[0] : null
        if (to !== null) {
            p.file = to
            loose.delete(to)
        }
    }
}

/** The next group of actions. Run them, look again, and repeat until there are none. */
export function plan(input: Input): Plan {
    const { notes, folders, skip } = input
    const problems: Problem[] = []
    const pages: Page[] = input.pages.map(({ id, page, record }) => {
        const own = input.local.get(id)
        return { id, page, base: own ?? record, fresh: !own, file: null }
    })
    const known = new Set(pages.map((p) => p.id))
    for (const [id, base] of input.local) if (!known.has(id)) pages.push({ id, page: null, base, fresh: false, file: null })

    // Every note, folders that already are a page, and the folders above those
    const entries = new Map<string, string | null>(notes)
    for (const p of pages) if (p.base && folders.has(p.base.path) && !entries.has(p.base.path)) entries.set(p.base.path, null)
    for (const [from, to] of input.moves) if (folders.has(to) && !entries.has(to) && pages.some((p) => p.base?.path === from)) entries.set(to, null)

    for (const path of [...entries.keys()]) {
        for (let up = parentOf(path); up; up = parentOf(up)) if (!entries.has(up)) entries.set(up, null)
    }

    locate(pages, entries, input.moves)
    const at = new Map(pages.filter((p) => p.file !== null).map((p) => [p.file!, p]))
    const hashAt = (path: string) => notes.get(path) ?? null
    const live = (p?: Page): p is Page & { page: PageInfo } => Boolean(p?.page && !p.page.trashed)
    const usable = pages.filter((p) => !skip.has(p.id) && !(p.file !== null && skip.has(p.file)))
    const tracked = pages.filter((p) => p.base).length
    const changed = (p: Page & { page: PageInfo }) => p.page.version !== p.base!.version
    const pageMoved = (p: Page & { page: PageInfo }) => p.page.title !== p.base!.title || p.page.parent_id !== p.base!.parent_id
    const done = (actions: Action[], removals = 0): Plan => ({ actions, problems, removals, tracked })

    // 1. Deleted on one side
    const cleanup: Action[] = []
    for (const p of usable) {
        if (!p.base) continue
        const { file, base, id } = p
        if (!live(p)) {
            if (file === null) {
                // A page in Trash that this computer never had needs nothing
                if (!p.fresh || p.page === null || p.base) cleanup.push({ type: "forget", id, path: base.path })
            } else if (hashAt(file) !== base.hash) {
                cleanup.push({ type: p.page ? "restorePage" : "forget", id, path: file })
            } else if (base.hash !== null) {
                cleanup.push({ type: "removeNote", id, path: file, hash: base.hash })
            } else {
                // A folder. Its pages moved up when it was trashed, so their notes leave it first
                const inside = [...entries.keys()].filter((path) => isUnder(path, file))
                const stuck = inside.some((path) => {
                    const owner = at.get(path)
                    return !owner || skip.has(path) || skip.has(owner.id) || owner.file !== owner.base!.path
                })
                if (!inside.length) cleanup.push({ type: "removeNote", id, path: file, hash: null })
                else if (stuck) cleanup.push({ type: p.page ? "restorePage" : "forget", id, path: file })
            }
        } else if (file === null) {
            if (!p.fresh && !changed(p) && !pageMoved(p)) cleanup.push({ type: "trashPage", id, path: base.path, version: p.page.version })
        } else if (hashAt(file) === null && base.hash !== null && !p.fresh && !changed(p)) {
            // The note went but its folder stayed
            cleanup.push({ type: "emptyPage", id, path: file, version: p.page.version })
        }
    }
    if (cleanup.length) {
        // Deepest first, so a folder is empty when its turn comes
        cleanup.sort((a, b) => byDepth(b.path, a.path))
        return done(cleanup, cleanup.filter((a) => a.type === "trashPage" || a.type === "emptyPage" || a.type === "removeNote").length)
    }

    // 2. New and moved in Obsidian
    const children = new Map<string | null, (Page & { page: PageInfo })[]>()
    const livePages = new Map(pages.filter(live).map((p) => [p.id, p]))
    for (const p of livePages.values()) {
        const parent = p.page.parent_id && livePages.has(p.page.parent_id) ? p.page.parent_id : null
        children.set(parent, [...(children.get(parent) ?? []), p])
    }
    for (const list of children.values()) list.sort((a, b) => (a.id < b.id ? -1 : 1))

    const inbound: Action[] = []
    const matched = new Map<string, Page>() // by path
    const pair = (parent: string | null, folder: string) => {
        for (const p of children.get(parent) ?? []) {
            let path = p.file
            if (path === null && !p.base && !skip.has(p.id)) {
                const same = join(folder, safeName(p.page.title))
                if (entries.has(same) && !at.has(same) && !matched.has(same) && !skip.has(same)) {
                    path = same
                    matched.set(same, p)
                }
            }
            if (path !== null) pair(p.id, path)
        }
    }
    pair(null, "")
    // A folder becomes a page for the sake of a note that needs it, not for notes about to leave it
    const wanted = (folder: string) => [...entries.keys()].some((path) => {
        const owner = at.get(path)
        return isUnder(path, folder) && depth(path) <= MAX_LEVELS && (owner ? owner.file !== owner.base!.path : notes.has(path))
    })
    const failed = new Set<string>()
    for (const path of [...entries.keys()].sort(byDepth)) {
        const p = at.get(path)
        const parent = parentOf(path)
        if (skip.has(path) || (p && skip.has(p.id))) {
            failed.add(path)
        } else if (p && p.file === p.base!.path) {
            continue
        } else if (depth(path) > MAX_LEVELS) {
            failed.add(path)
            if (notes.has(path)) problems.push({ path, reason: `Notes can be up to ${MAX_LEVELS} folders deep, counting the note.` })
        } else if (parent && failed.has(parent) && !at.has(parent)) {
            failed.add(path)
            problems.push({ path, reason: "The folder it's in couldn't be synced." })
        } else if (matched.has(path)) {
            inbound.push({ type: "match", id: matched.get(path)!.id, path })
        } else if (!p) {
            if (!notes.has(path) && !wanted(path)) continue
            inbound.push({ type: "createPage", path })
        } else if (live(p)) {
            // Moved into each other, one on each side: Obsidian's place wins, so first undo StudyBuddy's
            const between: (Page & { page: PageInfo })[] = []
            let up = livePages.get(at.get(parent)?.id ?? "")
            while (up && up !== p && !between.includes(up)) {
                between.push(up)
                up = livePages.get(up.page.parent_id ?? "")
            }
            const undo = up === p ? between.filter((b) => b.base && b.file !== null && b.page.parent_id !== b.base.parent_id) : []
            if (undo.length) {
                if (inbound.length) break // its folders may have to be made first
                return done(undo.map((b) => ({ type: "placePage", id: b.id, path: b.file!, title: b.page.title, page: b.page, base: b.base! })))
            }
            const title = nameOf(path) === nameOf(p.base!.path) ? p.page.title : nameOf(path)
            inbound.push({ type: "placePage", id: p.id, path, title, page: p.page, base: p.base! })
        }
    }
    if (inbound.length) return done(inbound)

    // 3. New and moved in StudyBuddy
    const outbound: Action[] = []
    const taken = new Set([...entries.keys(), ...folders].map((path) => path.toLowerCase()))
    const claimed = new Set<string>()
    const walk = (parent: string | null, folder: string): boolean => {
        for (const p of children.get(parent) ?? []) {
            if (skip.has(p.id) || (p.file !== null && failed.has(p.file))) continue
            const name = p.file !== null && p.page.title === p.base!.title ? nameOf(p.file) : safeName(p.page.title)
            let path = join(folder, name)
            if (p.file === null || pageMoved(p)) {
                // Its own name is free to it, unless another note differs from it only in capitals
                const own = p.file?.toLowerCase()
                const shared = [...entries.keys(), ...folders].some((e) => e !== p.file && e.toLowerCase() === own)
                path = freePath(path, new Set([...taken].filter((t) => t !== own || shared || claimed.has(t))))
                if (input.ignored(path)) {
                    problems.push({ path, reason: "Its place in Obsidian is in a folder you excluded." })
                    continue
                }
                taken.add(path.toLowerCase())
                claimed.add(path.toLowerCase())
                if (p.file === null) {
                    outbound.push({ type: "createNote", id: p.id, path })
                } else {
                    const from = p.file
                    const above = at.get(parentOf(from))
                    // An emptied folder can go, unless it is a page itself
                    const keep = above && live(above) && hashAt(parentOf(from)) === null
                    outbound.push({ type: "renameNote", id: p.id, from, path, page: p.page, base: p.base!, cleanup: keep ? null : parentOf(from) || null })
                    // Everything inside moved too, so look again before going on
                    if (from !== path && [...entries.keys()].some((e) => isUnder(e, from))) return false
                }
            }
            if (!walk(p.id, path)) return false
        }
        return true
    }
    walk(null, "")
    if (outbound.length) return done(outbound)

    // 4. Text
    const texts: Action[] = []
    for (const p of usable) {
        if (!live(p) || p.file === null || !p.base || failed.has(p.file)) continue
        const hash = hashAt(p.file)
        const edited = hash !== p.base.hash
        const { id, file: path } = p
        if (edited && hash === null) texts.push({ type: "pull", id, path, hash })
        else if (edited && (changed(p) || p.fresh)) texts.push({ type: "conflict", id, path, version: p.page.version })
        else if (edited) texts.push({ type: "push", id, path, version: p.page.version })
        else if (changed(p)) texts.push({ type: "pull", id, path, hash })
    }
    return done(texts)
}
