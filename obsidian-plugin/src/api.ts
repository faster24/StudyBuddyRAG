import { requestUrl } from "obsidian"

import type { Problem, Remote } from "./plan.ts"
import { ApiError, type Api, type RemotePage, type Saved } from "./sync.ts"

export type Link = { id: string; workspace_name: string; tutor: boolean }

/** What the student pastes: the server's address, the one-time code, and the app's address. */
export function readCode(text: string): { server: string; code: string; app: string } | null {
    const [server, code, app] = text.trim().split("#")
    try {
        const url = new URL(server)
        // Notes and the key would be readable on the way
        const safe = url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
        return safe && code ? { server: server.replace(/\/+$/, ""), code, app: new URL(app).origin } : null
    } catch {
        return null
    }
}

async function send<T>(server: string, key: string | null, method: string, path: string, body?: unknown): Promise<T> {
    // requestUrl isn't bound by the browser's cross-site rules, so the server needs no setting for it
    const response = await requestUrl({
        url: `${server}/obsidian/device${path}`, method, throw: false, contentType: "application/json",
        headers: key ? { Authorization: `Bearer ${key}` } : {}, ...(body !== undefined && { body: JSON.stringify(body) }),
    })
    if (response.status >= 400) {
        let detail: unknown
        try { detail = (response.json as { detail?: unknown }).detail } catch { /* not JSON */ }
        throw new ApiError(response.status, typeof detail === "string" ? detail : "StudyBuddy couldn't take this note.")
    }
    return (response.status === 204 ? undefined : response.json) as T
}

export const connect = (server: string, code: string, vault: string, folder: string) =>
    send<{ key: string; link: Link }>(server, null, "POST", "/connect", { code, vault, folder })

export function createApi(server: string, key: string) {
    const call = <T,>(method: string, path: string, body?: unknown) => send<T>(server, key, method, path, body)
    const page = (id: string, rest = "") => `/pages/${encodeURIComponent(id)}${rest}`
    const sync: Api = {
        state: async () => (await call<{ pages: Remote[] }>("GET", "/state")).pages,
        read: (id) => call<RemotePage>("GET", page(id)),
        create: (note) => call<Saved>("POST", "/pages", note),
        write: (id, note) => call<Saved>("PUT", page(id), note),
        confirm: (id, note) => call<Saved>("POST", page(id, "/confirm"), note),
        trash: (id, version) => call<void>("POST", page(id, "/trash"), { base_version: version }),
        empty: (id, version) => call<Saved>("POST", page(id, "/empty"), { base_version: version }),
        restore: (id) => call<void>("POST", page(id, "/restore")),
        forget: (id) => call<void>("DELETE", page(id)),
    }
    return {
        ...sync,
        finish: (problems: Problem[]) => call<{ more: boolean; tutor: boolean }>("POST", "/finish", { problems }),
        disconnect: () => call<void>("DELETE", "/link"),
    }
}
