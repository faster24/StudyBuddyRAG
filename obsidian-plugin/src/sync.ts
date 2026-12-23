// Carries out the plan. The vault and the server are passed in, so tests can use made-up ones.
import type { JSONContent } from "@tiptap/core"

import { noteToPage, pageToNote } from "../../src/lib/noteFormat.ts"
import {
    freePath, nameOf, parentOf, plan, type Action, type Base, type Input, type Plan, type Problem, type Remote,
} from "./plan.ts"

export type Vault = {
    /** Notes with the hash of their text, and folders. Hidden and excluded ones left out. Throws if the linked folder is gone. */
    list(): Promise<{ notes: Map<string, string>; folders: Set<string> }>
    read(path: string): Promise<string | null>
    /** Fails if the note exists. Makes the folders above it. */
    create(path: string, text: string): Promise<void>
    /** Only if the note still holds `was`. */
    replace(path: string, was: string, text: string): Promise<boolean>
    /** The note, and the folder with the same name. */
    rename(from: string, to: string): Promise<void>
    trash(path: string): Promise<void>
    createFolder(path: string): Promise<void>
    removeFolderIfEmpty(path: string): Promise<void>
}

export type RemotePage = {
    id: string; title: string; parent_id: string | null; version: number; content: JSONContent; properties: string; read_only_reason: string | null
}
type NoteFields = { path: string; file_hash: string | null; title: string; parent_id: string | null; properties: string | null }
type PageFields = NoteFields & { content: JSONContent | null; read_only_reason: string | null }
export type Saved = Base & { id: string }

export type Api = {
    state(): Promise<Remote[]>
    read(id: string): Promise<RemotePage>
    create(note: PageFields): Promise<Saved>
    write(id: string, note: PageFields & { base_version: number }): Promise<Saved>
    confirm(id: string, note: NoteFields & { version: number }): Promise<Saved>
    trash(id: string, version: number): Promise<void>
    empty(id: string, version: number): Promise<Saved>
    restore(id: string): Promise<void>
    forget(id: string): Promise<void>
}

export class ApiError extends Error {
    status: number
    constructor(status: number, message: string) {
        super(message)
        this.status = status
    }
}

/** Too many notes would go at once: the student has to agree first. */
export class NeedsApproval extends Error {
    removals: number
    constructor(removals: number) {
        super(`${removals} notes would be moved to trash.`)
        this.removals = removals
    }
}

export type SyncOptions = {
    vault: Vault
    api: Api
    local: Map<string, Base>
    moves: Map<string, string>
    ignored: (path: string) => boolean
    approved?: boolean
    onLocalChange?: () => void
}

const MAX_ROUNDS = 60
const MAX_TITLE = 200
const COPY = " (StudyBuddy copy)"

export async function hashOf(text: string): Promise<string> {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
    return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("")
}

// The student may be in the middle of something that explains it: a folder moved away, a vault still loading
export const needsApproval = ({ removals, tracked }: Plan) => (removals > 10 && removals > tracked / 4) || (removals > 1 && removals >= tracked)

const titleFrom = (path: string) => nameOf(path).slice(0, MAX_TITLE)

export async function look(options: SyncOptions, skip = new Set<string>()): Promise<{ input: Input; plan: Plan }> {
    const { notes, folders } = await options.vault.list()
    const input = { notes, folders, pages: await options.api.state(), local: options.local, moves: options.moves, skip, ignored: options.ignored }
    return { input, plan: plan(input) }
}

/** Sync until both sides match. Returns the notes that couldn't be. */
export async function sync(options: SyncOptions): Promise<Problem[]> {
    const { vault, api, local, moves } = options
    const skip = new Set<string>()
    const failures: Problem[] = []
    const remember = ({ id, ...base }: Saved, kept: Partial<Base> = {}) => {
        moves.delete(base.path) // about an earlier note with this name
        local.set(id, { path: base.path, hash: base.hash, version: base.version, title: base.title, parent_id: base.parent_id, ...kept })
        options.onLocalChange?.()
    }
    const drop = (id: string) => {
        local.delete(id)
        options.onLocalChange?.()
    }

    for (let round = 0; round < MAX_ROUNDS; round++) {
        const { input, plan: next } = await look(options, skip)
        if (!next.actions.length) {
            moves.clear()
            return [...failures, ...next.problems]
        }
        if (!options.approved && needsApproval(next)) throw new NeedsApproval(next.removals)

        const bases = new Map(input.pages.map((p) => [p.id, local.get(p.id) ?? p.record]))
        // Pages by where their note is now
        const ids = new Map<string, string>()
        for (const [id, base] of bases) {
            const page = input.pages.find((p) => p.id === id)?.page
            if (base && page && !page.trashed) ids.set(base.path, id)
        }
        for (const [from, to] of moves) if (ids.has(from)) ids.set(to, ids.get(from)!)
        for (const a of next.actions) if (a.type === "placePage" || a.type === "match") ids.set(a.path, a.id)
        const parentId = (path: string): string | null => {
            const parent = parentOf(path)
            if (parent && !ids.has(parent)) throw new ApiError(400, "The folder it's in couldn't be synced.")
            return parent ? ids.get(parent)! : null
        }
        const taken = () => new Set([...input.notes.keys(), ...input.folders].map((p) => p.toLowerCase()))

        const pushText = async (id: string, path: string, version: number, text: string) => {
            const base = bases.get(id)
            const page = noteToPage(text)
            const info = input.pages.find((p) => p.id === id)!.page!
            remember(await api.write(id, {
                path, file_hash: await hashOf(text), title: base ? base.title : info.title, parent_id: base ? base.parent_id : info.parent_id,
                content: page.content, properties: page.properties, read_only_reason: page.lost, base_version: version,
            }))
        }

        // Write the page to its note. `text` is what the note holds now, or null if there is none
        const pullText = async (id: string, path: string, page: RemotePage, text: string | null): Promise<void> => {
            const base = bases.get(id)
            const keep = { title: base?.title ?? page.title, parent_id: base ? base.parent_id : page.parent_id }
            let hash = text === null ? null : await hashOf(text)
            const blank = !pageToNote(page.content)
            const now = text === null ? null : noteToPage(text)
            const same = now !== null && pageToNote(now.content) === pageToNote(page.content)
            // An empty page with subpages is just a folder
            if (text === null && blank && (input.folders.has(path) || input.pages.some((p) => p.page?.parent_id === id && !p.page.trashed))) {
                await vault.createFolder(path)
            } else if (!same) {
                if (page.read_only_reason || now?.lost) {
                    throw new ApiError(400, "This note has formatting only Obsidian can hold. Copy it over from your other computer.")
                }
                const written = pageToNote(page.content, now?.properties ?? page.properties)
                if (text === null) await vault.create(path, written)
                else if (!await vault.replace(path, text, written)) return // edited just now: the next round sees it
                hash = await hashOf(written)
            }
            remember(await api.confirm(id, { path, file_hash: hash, version: page.version, ...keep, properties: now?.properties ?? null }))
        }

        // Changed on both sides. StudyBuddy's text goes to a copy first, so it is safe whatever happens next
        const keepBoth = async (id: string, path: string, page: RemotePage, text: string) => {
            const note = noteToPage(text)
            const theirs = pageToNote(page.content)
            const same = pageToNote(note.content) === theirs
            if (same && !note.lost) return pullText(id, path, page, text)
            if (theirs && !same) await vault.create(freePath(path + COPY, taken()), theirs)
            await pushText(id, path, page.version, text)
        }

        const run = async (a: Action): Promise<void> => {
            if (a.type === "forget") {
                await api.forget(a.id)
                drop(a.id)
            } else if (a.type === "restorePage") {
                await api.restore(a.id)
            } else if (a.type === "trashPage") {
                await api.trash(a.id, a.version)
                drop(a.id)
            } else if (a.type === "emptyPage") {
                const base = bases.get(a.id)!
                // Its place may have changed in StudyBuddy; that is still to come
                remember(await api.empty(a.id, a.version), { path: a.path, title: base.title, parent_id: base.parent_id })
            } else if (a.type === "removeNote") {
                if (a.hash !== null) {
                    const text = await vault.read(a.path)
                    if (text !== null && await hashOf(text) !== a.hash) return
                    if (text !== null) await vault.trash(a.path)
                }
                await vault.removeFolderIfEmpty(a.path)
                await api.forget(a.id)
                drop(a.id)
            } else if (a.type === "createPage") {
                const text = await vault.read(a.path)
                if (text === null && input.notes.has(a.path)) return
                const page = text === null ? null : noteToPage(text)
                const saved = await api.create({
                    path: a.path, file_hash: text === null ? null : await hashOf(text), title: titleFrom(a.path), parent_id: parentId(a.path),
                    content: page?.content ?? null, properties: page?.properties ?? "", read_only_reason: page?.lost ?? null,
                })
                remember(saved)
                ids.set(a.path, saved.id)
            } else if (a.type === "match") {
                const [page, text] = [await api.read(a.id), await vault.read(a.path)]
                if (text !== null && pageToNote(page.content) && text.trim()) await keepBoth(a.id, a.path, page, text)
                else if (text?.trim()) await pushText(a.id, a.path, page.version, text)
                else await pullText(a.id, a.path, page, text)
            } else if (a.type === "placePage") {
                // Followed; a new note may have the old name now
                for (let from = a.base.path, to = moves.get(from); to !== undefined; from = to, to = moves.get(from)) moves.delete(from)
                const saved = await api.write(a.id, {
                    path: a.path, file_hash: a.base.hash, title: a.title, parent_id: parentId(a.path), content: null, properties: null,
                    read_only_reason: null, base_version: a.page.version,
                })
                // Edits and a new title in StudyBuddy are still to come, so keep them visible to the next round
                remember(saved, {
                    ...(a.page.version !== a.base.version && { version: a.base.version }),
                    ...(a.title === a.page.title && { title: a.base.title }),
                })
            } else if (a.type === "renameNote") {
                if (a.from !== a.path) {
                    await vault.rename(a.from, a.path)
                    // For everything inside as well: they are renamed notes, not deleted and new ones
                    for (const path of new Set([...input.notes.keys(), ...input.folders, a.from])) {
                        if (path === a.from || path.startsWith(`${a.from}/`)) moves.set(path, a.path + path.slice(a.from.length))
                    }
                    if (a.cleanup) await vault.removeFolderIfEmpty(a.cleanup)
                }
                remember(await api.confirm(a.id, {
                    path: a.path, file_hash: a.base.hash, version: a.base.version, title: a.page.title, parent_id: a.page.parent_id, properties: null,
                }))
                moves.delete(a.from)
            } else if (a.type === "createNote") {
                const page = await api.read(a.id)
                bases.set(a.id, null)
                await pullText(a.id, a.path, page, null)
            } else {
                const text = await vault.read(a.path)
                if (a.type === "pull") {
                    if ((text === null ? null : await hashOf(text)) !== a.hash) return
                    await pullText(a.id, a.path, await api.read(a.id), text)
                } else if (text !== null) {
                    if (a.type === "push") await pushText(a.id, a.path, a.version, text)
                    else await keepBoth(a.id, a.path, await api.read(a.id), text)
                }
            }
        }

        for (const action of next.actions) {
            try {
                await run(action)
            } catch (error) {
                if (!(error instanceof ApiError) || error.status === 401 || error.status === 429 || error.status >= 500) throw error
                // Something changed while we worked: look again. A new page can't be out of date, so there it means "no room"
                if (error.status === 404 || (error.status === 409 && action.type !== "createPage")) break
                skip.add(action.type === "createPage" ? action.path : action.id)
                failures.push({ path: action.path, reason: error.message })
            }
        }
    }
    throw new Error("Your notes kept changing during the sync. It will try again.")
}
