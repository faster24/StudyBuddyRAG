// Autosave for one notebook page. No React and no "@/" imports, so tests/pageSaver.test.ts can run it in plain Node.

export type SaveStatus = "saved" | "dirty" | "saving" | "failed" | "conflict"
export type PageBody = { title: string; content: unknown }
export type LoadedPage = PageBody & { version: number }
export type SaveState = { status: SaveStatus; error: string | null; backupOff: boolean }

type Draft = PageBody & { base_version: number; tab: string }

export type SaverDeps = {
    save: (pageId: string, body: PageBody & { base_version: number }) => Promise<{ version: number }>
    load: (pageId: string) => Promise<LoadedPage>
    storage: Pick<Storage, "getItem" | "setItem" | "removeItem">
    tab: string
    // HTTP status of a failed request, or undefined if the server was never reached
    statusOf: (error: unknown) => number | undefined
    messageOf: (error: unknown) => string
    saveDelay?: number
    draftDelay?: number
    retryDelay?: number
}

const draftKey = (pageId: string) => `notebook_draft:${pageId}`

// The server trims titles and may order JSON keys differently, so compare meaning, not text
const canonical = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(canonical)
    if (value && typeof value === "object") {
        return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, canonical(v)]))
    }
    return value
}
const sameBody = (a: PageBody, b: PageBody): boolean =>
    a.title.trim() === b.title.trim() && JSON.stringify(canonical(a.content)) === JSON.stringify(canonical(b.content))

function readDraft(storage: SaverDeps["storage"], pageId: string): Draft | null {
    try {
        const draft = JSON.parse(storage.getItem(draftKey(pageId)) ?? "null") as Draft | null
        return draft && typeof draft.title === "string" && draft.content ? draft : null
    } catch {
        return null
    }
}

const discardDraft = (storage: SaverDeps["storage"], pageId: string) => storage.removeItem(draftKey(pageId))

// Saves still on their way when a page was closed. Opening the page again waits for them.
const leaving = new Map<string, Promise<void>>()

/** Resolves once every save from a page just closed has finished, so lists read the latest. */
export const savesLanded = async (): Promise<void> => {
    await Promise.all(leaving.values())
}

/** The page plus any unsaved draft this browser holds for it. */
export async function openPage<T extends LoadedPage>(
    pageId: string, load: (pageId: string) => Promise<T>, storage: SaverDeps["storage"],
): Promise<{ page: T; draft: PageBody | null; conflict: boolean }> {
    await leaving.get(pageId)
    const page = await load(pageId)
    const draft = readDraft(storage, pageId)
    if (!draft) return { page, draft: null, conflict: false }
    if (sameBody(draft, page)) {
        discardDraft(storage, pageId)
        return { page, draft: null, conflict: false }
    }
    return { page, draft: { title: draft.title, content: draft.content }, conflict: draft.base_version !== page.version }
}

export class PageSaver {
    state: SaveState = { status: "saved", error: null, backupOff: false }
    private pageId: string
    private version: number
    private deps: SaverDeps
    private onState: (state: SaveState) => void
    // The newest body not yet confirmed by the server
    private pending: PageBody | null = null
    private running: Promise<void> | null = null
    private saveTimer: ReturnType<typeof setTimeout> | undefined
    private draftTimer: ReturnType<typeof setTimeout> | undefined
    private closed = false

    constructor(pageId: string, version: number, deps: SaverDeps, onState: (state: SaveState) => void) {
        this.pageId = pageId
        this.version = version
        this.deps = deps
        this.onState = onState
    }

    get unsaved(): boolean {
        return this.pending !== null
    }

    change(body: PageBody) {
        this.pending = body
        clearTimeout(this.draftTimer)
        this.draftTimer = setTimeout(() => this.writeDraft(), this.deps.draftDelay ?? 500)
        if (this.state.status === "conflict") return
        if (!this.running) {
            this.set({ status: "dirty", error: null })
            this.schedule(this.deps.saveDelay ?? 1500)
        }
    }

    /** Start in conflict, for a draft based on an older version than the server's. */
    startInConflict(draft: PageBody) {
        this.pending = draft
        this.set({ status: "conflict" })
    }

    /** Save now if there is anything to save; resolves when nothing more is being sent. */
    flush(): Promise<void> {
        clearTimeout(this.saveTimer)
        if (this.running) return this.running
        if (!this.pending || this.state.status === "conflict") return Promise.resolve()
        this.running = this.run().finally(() => {
            this.running = null
        })
        return this.running
    }

    /** Drop unsaved changes for good, once the student has chosen another version. */
    discard() {
        this.pending = null
        clearTimeout(this.saveTimer)
        clearTimeout(this.draftTimer)
        discardDraft(this.deps.storage, this.pageId)
        this.set({ status: "saved", error: null })
    }

    writeDraft() {
        clearTimeout(this.draftTimer)
        if (!this.pending) return
        const draft: Draft = { ...this.pending, base_version: this.version, tab: this.deps.tab }
        try {
            this.deps.storage.setItem(draftKey(this.pageId), JSON.stringify(draft))
            if (this.state.backupOff) this.set({ backupOff: false })
        } catch {
            this.set({ backupOff: true })
        }
    }

    /** Leaving the page: keep a draft and send the last change without waiting for the timer. */
    close() {
        this.writeDraft()
        const last = this.flush()
        this.closed = true
        const done = last.finally(() => {
            if (leaving.get(this.pageId) === done) leaving.delete(this.pageId)
        })
        leaving.set(this.pageId, done)
    }

    private set(changes: Partial<SaveState>) {
        this.state = { ...this.state, ...changes }
        if (!this.closed) this.onState(this.state)
    }

    private schedule(delay: number) {
        clearTimeout(this.saveTimer)
        if (!this.closed) this.saveTimer = setTimeout(() => void this.flush(), delay)
    }

    // One request at a time; whatever was typed meanwhile goes in the next one, on the version just returned
    private async run() {
        while (this.pending) {
            const sent = this.pending
            this.set({ status: "saving", error: null })
            try {
                this.version = (await this.deps.save(this.pageId, { ...sent, base_version: this.version })).version
            } catch (error) {
                if (this.deps.statusOf(error) !== 409) return this.fail(error)
                try {
                    const server = await this.deps.load(this.pageId)
                    if (!sameBody(server, sent)) {
                        this.writeDraft()
                        this.set({ status: "conflict" })
                        return
                    }
                    // Our earlier save arrived but its reply was lost
                    this.version = server.version
                } catch (loadError) {
                    return this.fail(loadError)
                }
            }
            if (this.pending === sent) {
                this.pending = null
                clearTimeout(this.draftTimer)
                if (readDraft(this.deps.storage, this.pageId)?.tab === this.deps.tab) discardDraft(this.deps.storage, this.pageId)
            } else {
                this.writeDraft()
            }
        }
        this.set({ status: "saved", error: null })
    }

    private fail(error: unknown) {
        this.writeDraft()
        this.set({ status: "failed", error: this.deps.messageOf(error) })
        const status = this.deps.statusOf(error)
        // Other 4xx answers won't change by asking again; the next edit tries once more
        if (status === undefined || status >= 500 || status === 429) this.schedule(this.deps.retryDelay ?? 10_000)
    }
}
