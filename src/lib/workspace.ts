import { useSyncExternalStore } from "react"

// The workspace every request is about (sent as X-Workspace-Id). Unset means the student's General workspace.
const KEY = "workspace_id"
const CHANGED = "studybuddy:workspace-changed"

export const getWorkspaceId = (): string | null => localStorage.getItem(KEY)

// `quiet` records the id without telling pages to reload, for when the effective workspace hasn't changed
export function setWorkspaceId(id: string | null, quiet = false) {
    if (id) localStorage.setItem(KEY, id)
    else localStorage.removeItem(KEY)
    if (!quiet) window.dispatchEvent(new Event(CHANGED))
}

const subscribe = (onChange: () => void) => {
    window.addEventListener(CHANGED, onChange)
    return () => window.removeEventListener(CHANGED, onChange)
}

let snapshot = getWorkspaceId()
const read = () => snapshot

// Only explicit switches change the value pages are keyed on; quiet updates keep the old snapshot
window.addEventListener(CHANGED, () => {
    snapshot = getWorkspaceId()
})

export const useWorkspaceKey = (): string => useSyncExternalStore(subscribe, read) ?? "default"
