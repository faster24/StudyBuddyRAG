import assert from "node:assert/strict"
import { afterEach, beforeEach, test } from "node:test"

import { installPlugin, openLink } from "../src/lib/obsidianInstall.ts"

/** A folder in memory, with the few calls the installer makes. */
class Folder {
    items = new Map<string, Folder | string>()
    async getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<Folder> {
        if (!this.items.has(name) && options?.create) this.items.set(name, new Folder())
        const found = this.items.get(name)
        if (!(found instanceof Folder)) throw new DOMException("missing", "NotFoundError")
        return found
    }
    async getFileHandle(name: string, options?: { create?: boolean }) {
        if (!this.items.has(name) && options?.create) this.items.set(name, "")
        if (typeof this.items.get(name) !== "string") throw new DOMException("missing", "NotFoundError")
        return {
            getFile: async () => ({ text: async () => this.items.get(name) as string }),
            createWritable: async () => ({ write: async (text: string) => { this.items.set(name, text) }, close: async () => {} }),
        }
    }
    at(path: string): Folder | string | undefined {
        return path.split("/").reduce<Folder | string | undefined>((from, name) => from instanceof Folder ? from.items.get(name) : undefined, this)
    }
}

const PLUGIN = ".obsidian/plugins/studybuddy-sync"
const LIST = ".obsidian/community-plugins.json"
const install = (vault: Folder) => installPlugin(vault as unknown as FileSystemDirectoryHandle)
const vaultWith = (list?: string) => {
    const [vault, config] = [new Folder(), new Folder()]
    vault.items.set(".obsidian", config)
    if (list !== undefined) config.items.set("community-plugins.json", list)
    return vault
}

const realFetch = globalThis.fetch
let type = "text/javascript"
beforeEach(() => {
    type = "text/javascript"
    globalThis.fetch = async (url) => new Response(`new ${String(url).split("/").pop()}`, { headers: { "content-type": type } })
})
afterEach(() => { globalThis.fetch = realFetch })

test("installs into a vault that has no plugins", async () => {
    const vault = vaultWith()
    assert.deepEqual(await install(vault), { enabled: true })
    assert.equal(vault.at(`${PLUGIN}/main.js`), "new main.js")
    assert.equal(vault.at(`${PLUGIN}/manifest.json`), "new manifest.json")
    assert.deepEqual(JSON.parse(vault.at(LIST) as string), ["studybuddy-sync"])
})

test("installing again updates it, and keeps the link and other plugins", async () => {
    const vault = vaultWith('["dataview"]')
    await install(vault);
    (vault.at(PLUGIN) as Folder).items.set("data.json", "the key").set("main.js", "old")
    await install(vault)
    assert.equal(vault.at(`${PLUGIN}/main.js`), "new main.js")
    assert.equal(vault.at(`${PLUGIN}/data.json`), "the key")
    assert.deepEqual(JSON.parse(vault.at(LIST) as string), ["dataview", "studybuddy-sync"])
})

test("a plugin list it can't read is left alone", async () => {
    for (const list of ["[broken", '{"a":1}']) {
        const vault = vaultWith(list)
        assert.deepEqual(await install(vault), { enabled: false })
        assert.equal(vault.at(LIST), list)
    }
})

test("writes nothing to a folder that isn't a vault, or without a plugin to install", async () => {
    const plain = new Folder()
    await assert.rejects(install(plain), /isn't an Obsidian vault/)
    assert.equal(plain.items.size, 0)

    type = "text/html"
    const vault = vaultWith()
    await assert.rejects(install(vault), /couldn't be downloaded/)
    assert.equal((vault.at(".obsidian") as Folder).items.size, 0)
})

test("the link carries the whole code and the vault's name", () => {
    const code = "https://a.test/api#abc#https://a.test"
    const params = new URL(openLink(code, "My notes & more")).searchParams
    assert.equal(params.get("code"), code)
    assert.equal(params.get("vault"), "My notes & more")
})
