// The linked folder, as the sync sees it: paths from that folder, without ".md".
import { normalizePath, TFile, TFolder, type App } from "obsidian"

import { hashOf, type Vault } from "./sync.ts"

export class FolderVault implements Vault {
    private app: App
    private root: string
    private ignored: (path: string) => boolean
    private hashes = new Map<string, { mtime: number; size: number; hash: string }>()

    constructor(app: App, root: string, ignored: (path: string) => boolean) {
        this.app = app
        this.root = root
        this.ignored = ignored
    }

    /** The path for a file or folder in the vault, or null if it isn't part of the link. */
    inside(full: string): string | null {
        const path = this.root ? (full.startsWith(`${this.root}/`) ? full.slice(this.root.length + 1) : "") : full
        const name = path.replace(/\.md$/, "")
        return path && !this.ignored(name) ? name : null
    }

    private full = (path: string) => normalizePath(this.root ? `${this.root}/${path}` : path)

    private note(path: string): TFile | null {
        const file = this.app.vault.getAbstractFileByPath(`${this.full(path)}.md`)
        return file instanceof TFile ? file : null
    }

    private folder(path: string): TFolder | null {
        const folder = this.app.vault.getAbstractFileByPath(this.full(path))
        return folder instanceof TFolder ? folder : null
    }

    async list() {
        const { vault } = this.app
        // Without this, a moved folder would look like every note in it was deleted
        if (this.root && !(vault.getAbstractFileByPath(this.root) instanceof TFolder)) {
            throw new Error(`The folder "${this.root}" isn't in this vault any more. Nothing was changed.`)
        }
        const notes = new Map<string, string>()
        const folders = new Set<string>()
        for (const file of vault.getAllLoadedFiles()) {
            const path = this.inside(file.path)
            if (path === null || file.path === "/") continue
            if (file instanceof TFolder) {
                folders.add(path)
            } else if (file instanceof TFile && file.extension === "md") {
                const { mtime, size } = file.stat
                let known = this.hashes.get(file.path)
                if (known?.mtime !== mtime || known.size !== size) {
                    known = { mtime, size, hash: await hashOf(await vault.read(file)) }
                    this.hashes.set(file.path, known)
                }
                notes.set(path, known.hash)
            }
        }
        return { notes, folders }
    }

    async read(path: string) {
        const file = this.note(path)
        return file && this.app.vault.read(file)
    }

    async create(path: string, text: string) {
        const at = path.lastIndexOf("/")
        await this.createFolder(at > 0 ? path.slice(0, at) : "")
        await this.app.vault.create(`${this.full(path)}.md`, text)
    }

    async replace(path: string, was: string, text: string) {
        const file = this.note(path)
        if (!file) return false
        let replaced = false
        await this.app.vault.process(file, (now) => {
            replaced = now === was
            return replaced ? text : now
        })
        this.hashes.delete(file.path)
        return replaced
    }

    async rename(from: string, to: string) {
        const [file, folder] = [this.note(from), this.folder(from)]
        const at = to.lastIndexOf("/")
        await this.createFolder(at > 0 ? to.slice(0, at) : "")
        // Through the file manager, which also updates links to the note
        if (folder) await this.app.fileManager.renameFile(folder, this.full(to))
        if (file) await this.app.fileManager.renameFile(file, `${this.full(to)}.md`)
    }

    async trash(path: string) {
        const file = this.note(path)
        // Not fileManager.trashFile: that deletes for good if the student has chosen so for their own deletions
        if (file) await this.app.vault.trash(file, true)
    }

    async createFolder(path: string) {
        let at = this.root
        for (const part of path.split("/").filter(Boolean)) {
            at = at ? `${at}/${part}` : part
            if (!this.app.vault.getAbstractFileByPath(at)) await this.app.vault.createFolder(at)
        }
    }

    async removeFolderIfEmpty(path: string) {
        const folder = this.folder(path)
        if (!folder) return
        // Asks the disk, because hidden files aren't in Obsidian's own list
        const { files, folders } = await this.app.vault.adapter.list(folder.path)
        if (!files.length && !folders.length) await this.app.vault.delete(folder)
    }
}
