const ID = "studybuddy-sync"

// Missing from TypeScript's DOM types: only Chrome and Edge on a computer have it
declare global {
    interface Window {
        showDirectoryPicker?: (options?: { id?: string; mode?: "read" | "readwrite" }) => Promise<FileSystemDirectoryHandle>
    }
}

export const canInstall = () => "showDirectoryPicker" in window

const orNull = (error: unknown) => {
    if (error instanceof DOMException && error.name === "NotFoundError") return null
    throw error
}

async function download(name: string): Promise<string> {
    const response = await fetch(`/obsidian-plugin/${name}`, { cache: "no-cache" })
    // Without a plugin build the server answers with the app's own page
    if (!response.ok || response.headers.get("content-type")?.includes("text/html")) throw new Error("The plugin couldn't be downloaded. Try again later.")
    return response.text()
}

async function write(folder: FileSystemDirectoryHandle, name: string, text: string) {
    const file = await (await folder.getFileHandle(name, { create: true })).createWritable()
    await file.write(text)
    await file.close()
}

/** Turn the plugin on in Obsidian's own list. False if the list can't be read, which is then left as it is. */
async function enable(config: FileSystemDirectoryHandle): Promise<boolean> {
    const name = "community-plugins.json"
    const file = await config.getFileHandle(name).catch(orNull)
    let ids: unknown = []
    if (file) {
        try { ids = JSON.parse(await (await file.getFile()).text()) } catch { return false }
    }
    if (!Array.isArray(ids)) return false
    if (!ids.includes(ID)) await write(config, name, JSON.stringify([...ids, ID], null, 2))
    return true
}

/** Put the plugin in a vault, or update it. Its data.json holds the link's key and is never touched. */
export async function installPlugin(vault: FileSystemDirectoryHandle): Promise<{ enabled: boolean }> {
    const config = await vault.getDirectoryHandle(".obsidian").catch(orNull)
    if (!config) throw new Error("That folder isn't an Obsidian vault. Choose the folder that holds your notes.")
    const [main, manifest] = await Promise.all([download("main.js"), download("manifest.json")])
    const plugins = await config.getDirectoryHandle("plugins", { create: true })
    const folder = await plugins.getDirectoryHandle(ID, { create: true })
    await write(folder, "main.js", main)
    await write(folder, "manifest.json", manifest)
    return { enabled: await enable(config) }
}

/** Opens the plugin's settings with the code filled in. Without a vault, Obsidian uses the one last open. */
export const openLink = (code: string, vault?: string) =>
    `obsidian://${ID}?${vault ? `vault=${encodeURIComponent(vault)}&` : ""}code=${encodeURIComponent(code)}`
