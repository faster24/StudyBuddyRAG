import { debounce, Modal, normalizePath, Notice, Platform, Plugin, PluginSettingTab, Setting, TFolder, type App } from "obsidian"

import { noteToPage } from "../../src/lib/noteFormat.ts"
import { connect, createApi, readCode } from "./api.ts"
import type { Base, Problem } from "./plan.ts"
import { ApiError, look, NeedsApproval, sync } from "./sync.ts"
import { FolderVault } from "./vault.ts"

// Kept in the vault's plugin folder, so a second computer that shares the vault shares the link
type Settings = {
    server: string; app: string; key: string; workspace: string
    folder: string; excluded: string[]
    started: boolean // the student has seen what the first sync will do and agreed
}
const EMPTY: Settings = { server: "", app: "", key: "", workspace: "", folder: "", excluded: [], started: false }

// Kept on this computer only: what it last saw. Shared, it would hide which computer is behind
const SEEN = "studybuddy-sync-seen"
const EVERY = 60_000
const AFTER_EDIT = 4_000

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

function ask(app: App, title: string, lines: string[], yes: string): Promise<boolean> {
    return new Promise((resolve) => {
        const modal = new Modal(app)
        let answer = false
        modal.titleEl.setText(title)
        for (const line of lines) modal.contentEl.createEl("p", { text: line })
        new Setting(modal.contentEl)
            .addButton((b) => b.setButtonText("Cancel").onClick(() => modal.close()))
            .addButton((b) => b.setButtonText(yes).setCta().onClick(() => {
                answer = true
                modal.close()
            }))
        modal.onClose = () => resolve(answer)
        modal.open()
    })
}

export default class StudyBuddySync extends Plugin {
    settings: Settings = EMPTY
    problems: Problem[] = []
    message = ""
    onStatus: (() => void) | null = null
    private seen = new Map<string, Base>()
    private moves = new Map<string, string>()
    private vault: FolderVault | null = null
    private status!: HTMLElement
    private running: Promise<void> | null = null
    private again = false
    private approval: NeedsApproval | null = null

    private soon = debounce(() => void this.sync(), AFTER_EDIT, true)

    async onload() {
        this.settings = { ...EMPTY, ...(await this.loadData() as Partial<Settings> | null) }
        this.seen = new Map(this.app.loadLocalStorage(SEEN) as [string, Base][] | null ?? [])
        this.openVault()

        this.status = this.addStatusBarItem()
        this.status.addClass("mod-clickable")
        this.registerDomEvent(this.status, "click", () => void (this.approval ? this.approve() : this.sync()))
        const tab = new SyncSettings(this.app, this)
        this.addSettingTab(tab)
        // Any website can open this link, so it only fills in the form. The student still connects and confirms
        this.registerObsidianProtocolHandler("studybuddy-sync", ({ code }) => {
            if (this.settings.key) return void new Notice(`StudyBuddy: this vault is already linked to "${this.settings.workspace}". Disconnect it first to link another workspace.`)
            tab.code = code ?? ""
            // Not in Obsidian's types
            const { setting } = this.app as App & { setting?: { open(): void; openTabById(id: string): void } }
            if (!setting) return void new Notice("StudyBuddy: your code is filled in. Open Settings, then StudyBuddy Sync.", 0)
            setting.open()
            setting.openTabById(this.manifest.id)
            tab.display() // it may have been open already, showing the old code
        })
        this.addCommand({ id: "sync-now", name: "Sync now", callback: () => void this.sync() })
        this.registerMarkdownCodeBlockProcessor("studybuddy", (source, el, ctx) => this.card(source, el, ctx.sourcePath))

        // Before this the vault is still loading, and its notes would look deleted
        this.app.workspace.onLayoutReady(() => {
            const changed = (path: string) => { if (this.vault && this.vault.inside(path) !== null) this.soon() }
            this.registerEvent(this.app.vault.on("create", (file) => changed(file.path)))
            this.registerEvent(this.app.vault.on("modify", (file) => changed(file.path)))
            this.registerEvent(this.app.vault.on("delete", (file) => changed(file.path)))
            this.registerEvent(this.app.vault.on("rename", (file, old) => {
                const [from, to] = [this.vault?.inside(old), this.vault?.inside(file.path)]
                if (from && to && from !== to) this.moves.set(from, to)
                changed(old)
                changed(file.path)
            }))
            this.registerInterval(window.setInterval(() => void this.sync(), EVERY))
            // Obsidian was closed before the student answered
            if (this.settings.key && !this.settings.started) void this.unlink()
            void this.sync()
        })
        this.show(this.settings.key ? "Waiting" : "Not connected")
    }

    onunload() {
        this.saveSeen()
    }

    private openVault() {
        const { folder, excluded, key } = this.settings
        const ignored = this.ignored(excluded)
        this.vault = key ? new FolderVault(this.app, folder, ignored) : null
    }

    private ignored = (excluded: string[]) => (path: string) => excluded.some((folder) => path === folder || path.startsWith(`${folder}/`))

    private saveSeen() {
        this.app.saveLocalStorage(SEEN, this.settings.key ? [...this.seen] : null)
    }

    private show(message: string) {
        this.message = message
        this.status.setText(`StudyBuddy: ${message}`)
        this.onStatus?.()
    }

    private options() {
        return {
            vault: this.vault!, api: createApi(this.settings.server, this.settings.key), local: this.seen, moves: this.moves,
            ignored: this.ignored(this.settings.excluded),
        }
    }

    /** One sync at a time. A change during one starts another. */
    sync(approved = false): Promise<void> {
        if (!this.settings.key || !this.settings.started) return Promise.resolve()
        if (this.running) {
            this.again = true
            return this.running
        }
        this.running = this.syncOnce(approved).finally(() => {
            this.running = null
            if (this.again) {
                this.again = false
                this.soon()
            }
        })
        return this.running
    }

    private async syncOnce(approved: boolean) {
        // The question stays until it's answered
        if (this.approval && !approved) return
        this.show("Syncing…")
        const options = this.options()
        try {
            this.problems = await sync({ ...options, approved })
            this.saveSeen()
            while ((await options.api.finish(this.problems)).more) this.show("Preparing notes for the tutor…")
            this.approval = null
            this.show(this.problems.length ? `${count(this.problems.length, "note")} not synced` : "Synced")
        } catch (error) {
            if (error instanceof NeedsApproval) {
                this.approval = error
                this.show("Needs your OK")
                new Notice(`StudyBuddy: ${error.message} Nothing has been changed. Click "StudyBuddy: Needs your OK" in the status bar.`, 0)
            } else if (error instanceof ApiError && error.status === 401) {
                await this.forgetLink()
                new Notice("StudyBuddy: this folder is no longer linked. Your notes are still here. Connect again in the plugin's settings.", 0)
            } else if (error instanceof ApiError) {
                this.show("StudyBuddy had a problem. Trying again soon")
            } else {
                // Without a network requestUrl throws its own error, which says little
                const own = error instanceof Error && !/net::|ERR_|request failed/i.test(error.message)
                this.show(own ? error.message : "Can't reach StudyBuddy")
            }
        } finally {
            this.saveSeen()
        }
    }

    async approve() {
        if (!this.approval) return
        const n = this.approval.removals
        const go = await ask(this.app, "Move these to trash?", [
            `${count(n, "note")} went missing on one side since the last sync. If you go on, they're moved to trash on the other side too.`,
            "If you didn't delete them, cancel, put them back, and sync again.",
        ], `Move ${n} to trash`)
        if (go) return this.sync(true)
        // Look again: they may be back
        this.approval = null
        this.show("Paused until the next sync")
    }

    /** Connect, show what will happen, and start only if the student agrees. */
    async link(text: string, folder: string, excluded: string[]): Promise<void> {
        const code = readCode(text)
        if (!code) throw new Error("That code isn't complete. Copy it again from Integrations in StudyBuddy.")
        const root = folder.trim() ? normalizePath(folder.trim()) : ""
        if (root && !(this.app.vault.getAbstractFileByPath(root) instanceof TFolder)) throw new Error(`There's no folder "${root}" in this vault.`)

        const { key, link } = await connect(code.server, code.code, this.app.vault.getName(), root)
        this.settings = {
            server: code.server, app: code.app, key, workspace: link.workspace_name, folder: root,
            excluded: excluded.map((f) => normalizePath(f.trim())).filter((f) => f && f !== "/"), started: false,
        }
        this.seen.clear()
        this.moves.clear()
        this.problems = []
        this.approval = null
        this.openVault()
        await this.saveData(this.settings)

        let go = false
        try {
            const { input, plan } = await look(this.options())
            const [notes, pages] = [input.notes.size, input.pages.filter((p) => p.page && !p.page.trashed).length]
            const both = plan.actions.filter((a) => a.type === "match").length
            let locked = 0
            for (const path of input.notes.keys()) if (noteToPage(await this.vault!.read(path) ?? "").lost) locked++
            go = await ask(this.app, `Sync with "${link.workspace_name}"?`, [
                `${count(notes, "note")} from ${root ? `"${root}"` : "this whole vault"} will be copied to StudyBuddy at ${new URL(code.server).host}.`,
                `${count(pages, "page")} in StudyBuddy will be added here${both ? `, except that ${both} with the same name will be paired up. If their text differs, both are kept` : ""}.`,
                ...(locked ? [`${count(locked, "note")} can only be edited in Obsidian, because StudyBuddy can't hold everything in them.`] : []),
                "If you let the tutor use these notes in StudyBuddy, their text is also sent to the AI service it uses.",
                "It's a good idea to make a copy of your vault first.",
            ], "Start syncing")
        } finally {
            if (!go) await this.unlink()
        }
        if (!go) return
        this.settings.started = true
        await this.saveData(this.settings)
        await this.sync()
    }

    /** Notes and pages stay where they are. */
    async unlink() {
        try {
            await createApi(this.settings.server, this.settings.key).disconnect()
        } catch (error) {
            if (!(error instanceof ApiError && error.status === 401)) {
                new Notice("StudyBuddy couldn't be reached. Disconnect in StudyBuddy too, under Integrations.", 0)
            }
        }
        await this.forgetLink()
    }

    private async forgetLink() {
        this.settings = { ...EMPTY }
        this.seen.clear()
        this.problems = []
        this.approval = null
        this.openVault()
        await this.saveData(this.settings)
        this.saveSeen()
        this.show("Not connected")
    }

    /** Quizzes, flashcards and sources from StudyBuddy, which are kept in a note as a small block of data. */
    private card(source: string, el: HTMLElement, sourcePath: string) {
        let data: { quiz?: unknown; cards?: unknown; sources?: unknown } = {}
        try { data = JSON.parse(source) as typeof data } catch { /* shown as unknown below */ }
        const text = data.quiz ? "Quiz" : Array.isArray(data.cards) ? count(data.cards.length, "flashcard")
            : Array.isArray(data.sources) ? `Source: ${data.sources.map((s) => String((s as { label?: unknown } | null)?.label ?? "")).join("; ") || "saved chat answer"}`
            : "Something from StudyBuddy"
        const box = el.createDiv({ cls: "callout" })
        box.createSpan({ text: `${text} ` })
        const path = this.vault?.inside(sourcePath)
        const id = [...this.seen].find(([, base]) => base.path === path)?.[0]
        if (id && this.settings.app) box.createEl("a", { text: "Open in StudyBuddy", href: `${this.settings.app}/notebook/${encodeURIComponent(id)}` })
    }
}

class SyncSettings extends PluginSettingTab {
    private plugin: StudyBuddySync
    code = ""
    private folder = ""
    private excluded = ""

    constructor(app: App, plugin: StudyBuddySync) {
        super(app, plugin)
        this.plugin = plugin
    }

    display() {
        const { containerEl, plugin } = this
        containerEl.empty()
        plugin.onStatus = null
        if (plugin.settings.key) this.connected()
        else this.disconnected()
    }

    hide() {
        this.plugin.onStatus = null
    }

    private connected() {
        const { containerEl, plugin } = this
        const { workspace, folder, excluded } = plugin.settings
        const place = folder ? `"${folder}"` : "This whole vault"
        const link = new Setting(containerEl).setName(`Linked to "${workspace}"`)
        const problems = containerEl.createDiv()
        const show = () => {
            if (!plugin.settings.key) return this.display()
            link.setDesc(`${place}${excluded.length ? `, without ${excluded.join(", ")}` : ""}. ${plugin.message}`)
            problems.empty()
            if (!plugin.problems.length) return
            problems.createEl("p", { text: "Not synced:" })
            const list = problems.createEl("ul")
            for (const p of plugin.problems) list.createEl("li", { text: `${p.path}: ${p.reason}` })
        }
        show()
        plugin.onStatus = show
        link.addButton((b) => b.setButtonText("Sync now").setCta().onClick(() => void (plugin.message === "Needs your OK" ? plugin.approve() : plugin.sync())))
        new Setting(containerEl).setName("Disconnect").setDesc("Your notes stay here, and your pages stay in StudyBuddy.")
            .addButton((b) => b.setButtonText("Disconnect").setWarning().onClick(async () => {
                if (await ask(this.app, "Disconnect from StudyBuddy?", ["Notes and pages stay where they are, but stop syncing."], "Disconnect")) await plugin.unlink()
                this.display()
            }))
    }

    private disconnected() {
        const { containerEl, plugin } = this
        containerEl.createEl("p", { text: "This copies the notes you choose to your StudyBuddy account, and keeps both sides the same while Obsidian is open." })
        new Setting(containerEl).setName("Code").setDesc("In StudyBuddy, open Integrations and get a code under Obsidian. Open in Obsidian fills it in here, or you can paste it. It works once, for 10 minutes.")
            .addText((t) => t.setValue(this.code).onChange((v) => { this.code = v }))
        new Setting(containerEl).setName("Folder").setDesc("The folder to sync, such as School/Biology. Leave empty for the whole vault.")
            .addText((t) => t.setValue(this.folder).onChange((v) => { this.folder = v }))
        new Setting(containerEl).setName("Leave out").setDesc("Folders inside it that should never be sent, one on each line. This can't be changed while connected.")
            .addTextArea((t) => t.setValue(this.excluded).onChange((v) => { this.excluded = v }))
        const error = containerEl.createEl("p", { cls: "mod-warning" })
        new Setting(containerEl).addButton((b) => b.setButtonText("Connect").setCta().onClick(async () => {
            b.setDisabled(true)
            error.setText("")
            try {
                await plugin.link(this.code, this.folder, this.excluded.split("\n"))
                this.code = ""
                this.display()
            } catch (e) {
                error.setText(e instanceof ApiError || (e instanceof Error && !/net::|ERR_/.test(e.message)) ? e.message : "Couldn't reach StudyBuddy.")
                b.setDisabled(false)
            }
        }))
        containerEl.createEl("p", {
            cls: "setting-item-description",
            text: "The key for this link is kept in this vault's plugin settings. Anyone you share the whole vault with, including hidden files, could use it to read and change this workspace's notebook."
                + (Platform.isMobile ? " This plugin has only been tested on computers." : ""),
        })
    }
}
