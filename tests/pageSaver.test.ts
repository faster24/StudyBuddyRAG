import assert from "node:assert/strict"
import { test } from "node:test"

import { openPage, PageSaver, type LoadedPage, type PageBody, type SaverDeps } from "../src/lib/pageSaver.ts"

const body = (text: string): PageBody => ({ title: "T", content: { type: "doc", text } })
const httpError = (status?: number) => Object.assign(new Error(`HTTP ${status}`), { status })
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function setup(id: string) {
    const server: LoadedPage = { ...body("start"), version: 1 }
    const items = new Map<string, string>()
    const sent: string[] = []
    const hooks: { before?: () => Promise<void> | void; after?: () => void } = {}
    const deps: SaverDeps = {
        save: async (_id, { base_version, ...next }) => {
            sent.push((next.content as { text: string }).text)
            await hooks.before?.()
            if (base_version !== server.version) throw httpError(409)
            Object.assign(server, next, { version: server.version + 1 })
            hooks.after?.()
            return { version: server.version }
        },
        load: async () => ({ ...server }),
        storage: {
            getItem: (k) => items.get(k) ?? null,
            setItem: (k, v) => void items.set(k, v),
            removeItem: (k) => void items.delete(k),
        },
        tab: "tab-1",
        statusOf: (e) => (e as { status?: number }).status,
        messageOf: (e) => (e as Error).message,
        saveDelay: 10, draftDelay: 2, retryDelay: 15,
    }
    const saver = new PageSaver(id, 1, deps, () => {})
    return { server, items, sent, hooks, deps, saver }
}

test("saves once after typing stops and clears the draft", async () => {
    const t = setup("a")
    t.saver.change(body("h"))
    t.saver.change(body("hello"))
    assert.equal(t.saver.state.status, "dirty")
    await wait(40)
    assert.deepEqual(t.sent, ["hello"])
    assert.equal(t.saver.state.status, "saved")
    assert.equal(t.saver.unsaved, false)
    assert.equal(t.items.size, 0)
})

test("typing during a save is sent next, on the new version", async () => {
    const t = setup("b")
    let release = () => {}
    t.hooks.before = () => new Promise<void>((resolve) => { release = resolve })
    t.saver.change(body("one"))
    const done = t.saver.flush()
    t.saver.change(body("two"))
    t.hooks.before = undefined
    release()
    await done
    assert.deepEqual(t.sent, ["one", "two"])
    assert.equal(t.server.version, 3)
    assert.equal(t.saver.state.status, "saved")
})

test("a lost reply is recognised as saved, not a conflict", async () => {
    const t = setup("c")
    t.hooks.after = () => { throw httpError(undefined) }
    t.saver.change(body("mine"))
    await t.saver.flush()
    assert.equal(t.saver.state.status, "failed")
    t.hooks.after = undefined
    await t.saver.flush()
    assert.equal(t.saver.state.status, "saved")
    assert.equal(t.server.version, 2)
})

test("a real conflict stops saving and keeps the draft", async () => {
    const t = setup("d")
    Object.assign(t.server, body("other tab"), { version: 2 })
    t.saver.change(body("mine"))
    await t.saver.flush()
    assert.equal(t.saver.state.status, "conflict")
    t.saver.change(body("mine, more"))
    await wait(40)
    assert.equal(t.sent.length, 1)
    assert.deepEqual(t.server.content, body("other tab").content)
    const opened = await openPage("d", t.deps.load, t.deps.storage)
    assert.equal(opened.conflict, true)
    assert.deepEqual(opened.draft, body("mine, more"))
})

test("network and server errors retry; a refused page doesn't", async () => {
    const t = setup("e")
    let failures = 2
    t.hooks.before = () => { if (failures-- > 0) throw httpError(failures ? undefined : 503) }
    t.saver.change(body("x"))
    await t.saver.flush()
    assert.equal(t.saver.state.status, "failed")
    assert.equal(t.items.size, 1)
    await wait(80)
    assert.equal(t.saver.state.status, "saved")

    const refused = setup("f")
    refused.hooks.before = () => { throw httpError(413) }
    refused.saver.change(body("huge"))
    await refused.saver.flush()
    await wait(50)
    assert.equal(refused.sent.length, 1)
    assert.equal(refused.saver.state.error, "HTTP 413")
    assert.equal(refused.items.size, 1)
})

test("reopening right after leaving waits for the last save", async () => {
    const t = setup("g")
    t.hooks.before = () => wait(20)
    t.saver.change(body("last words"))
    t.saver.close()
    const opened = await openPage("g", t.deps.load, t.deps.storage)
    assert.deepEqual(opened.page.content, body("last words").content)
    assert.equal(opened.draft, null)
})

test("a draft on the current version is restored without a conflict", async () => {
    const t = setup("h")
    t.hooks.before = () => { throw httpError(undefined) }
    t.saver.change(body("offline"))
    t.saver.close()
    const opened = await openPage("h", t.deps.load, t.deps.storage)
    assert.equal(opened.conflict, false)
    assert.deepEqual(opened.draft, body("offline"))
})

test("another tab's draft survives this tab's save, and a full disk is reported", async () => {
    const t = setup("i")
    t.saver.change(body("mine"))
    t.deps.storage.setItem("notebook_draft:i", JSON.stringify({ ...body("theirs"), base_version: 1, tab: "tab-2" }))
    await t.saver.flush()
    assert.equal(t.items.size, 1)

    t.deps.storage.setItem = () => { throw new Error("QuotaExceededError") }
    t.saver.change(body("more"))
    t.saver.writeDraft()
    assert.equal(t.saver.state.backupOff, true)
    await t.saver.flush()
    assert.equal(t.saver.state.status, "saved")
})
