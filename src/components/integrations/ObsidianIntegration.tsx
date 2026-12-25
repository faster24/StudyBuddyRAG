import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import logo from "@/assets/logos/obsidian.svg"
import IntegrationCard from "@/components/integrations/IntegrationCard"
import ObsidianSetup from "@/components/integrations/ObsidianSetup"
import { NEW_SETUP, type Setup } from "@/components/integrations/setup"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { confirm } from "@/lib/dialogs"
import { getErrorMessage } from "@/lib/errors"
import ObsidianService from "@/services/obsidianService"
import WorkspaceService from "@/services/workspaceService"
import type { ObsidianLink, Workspace } from "@/types/type.ts"

const lastSync = (link: ObsidianLink) =>
    link.last_sync ? `Last synced ${new Date(link.last_sync).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : "Not synced yet"

function LinkedFolder({ link, onChange }: { link: ObsidianLink; onChange: () => void }) {
    const [busy, setBusy] = useState(false)

    const run = async (work: () => Promise<unknown>, fallback: string) => {
        try {
            setBusy(true)
            await work()
            onChange()
        } catch (err) {
            toast.error(getErrorMessage(err, fallback))
        } finally {
            setBusy(false)
        }
    }

    const disconnect = async () => {
        if (await confirm({
            title: "Disconnect this folder?", description: `"${link.workspace_name}" stops syncing with Obsidian. Your notes and pages stay.`, action: "Disconnect", destructive: true,
        })) {
            void run(() => ObsidianService.disconnect(link.id), "We couldn't disconnect this folder.")
        }
    }

    return (
        <li className="space-y-3 rounded-lg border p-4">
            <div>
                <p className="break-words text-sm font-medium">{link.workspace_name} ↔ {[link.vault, link.folder].filter(Boolean).join("/")}</p>
                <p className="text-sm text-muted-foreground">{link.notes === 1 ? "1 note" : `${link.notes} notes`}. {lastSync(link)}</p>
            </div>
            <div className="flex items-start gap-3">
                <Checkbox id={`tutor-${link.id}`} className="mt-0.5" checked={link.tutor} disabled={busy} aria-describedby={`tutor-${link.id}-help`}
                          onCheckedChange={(on) => void run(() => ObsidianService.setTutor(link.id, on === true), "We couldn't change this.")} />
                <div className="space-y-1">
                    <label htmlFor={`tutor-${link.id}`} className="cursor-pointer text-sm font-medium">Let the tutor use these notes</label>
                    <p id={`tutor-${link.id}-help`} className="text-sm text-muted-foreground">
                        For answers, quizzes and flashcards. Sends their text to the AI service StudyBuddy uses, from the next sync.
                    </p>
                </div>
            </div>
            {link.problems.length ? (
                <details className="text-sm">
                    <summary className="cursor-pointer font-medium">{link.problems.length === 1 ? "1 note isn't" : `${link.problems.length} notes aren't`} synced</summary>
                    <ul className="mt-2 space-y-1 text-muted-foreground">
                        {link.problems.map((p) => <li key={p.path} className="break-words"><span className="text-foreground">{p.path}</span>: {p.reason}</li>)}
                    </ul>
                </details>
            ) : null}
            <Button type="button" className="h-10" variant="outline" disabled={busy} onClick={() => void disconnect()}>Disconnect</Button>
        </li>
    )
}

export default function ObsidianIntegration() {
    const [links, setLinks] = useState<ObsidianLink[] | null>(null)
    const [workspaces, setWorkspaces] = useState<Workspace[]>([])
    const [error, setError] = useState<string | null>(null)
    // Kept here rather than in the panel, so closing it keeps the student's place
    const [setup, setSetup] = useState<Setup>(NEW_SETUP)
    const [adding, setAdding] = useState(false)
    // The workspace a code was made for, until its vault shows up
    const waiting = useRef<string | null>(null)

    const load = useCallback(() => Promise.all([ObsidianService.list(), WorkspaceService.list()]).then(([found, all]) => {
        setLinks(found)
        setWorkspaces(all)
        setError(null)
        if (waiting.current && found.some((link) => link.workspace_id === waiting.current)) {
            waiting.current = null
            setSetup(NEW_SETUP)
            setAdding(false)
            toast.success("Vault connected")
        }
    }, (err) => setError(getErrorMessage(err, "We couldn't load your Obsidian folders."))), [])
    useEffect(() => {
        void load()
        // Back from Obsidian: show the new link
        window.addEventListener("focus", load)
        return () => window.removeEventListener("focus", load)
    }, [load])

    const change = (changes: Partial<Setup>) => {
        if (changes.code) waiting.current = changes.code.workspace
        setSetup((old) => ({ ...old, ...changes }))
    }

    const free = workspaces.filter((w) => !w.archived && !links?.some((link) => link.workspace_id === w.id))
    const unsynced = links?.reduce((n, link) => n + link.problems.length, 0) ?? 0
    const summary = error ? <span role="alert" className="text-destructive">{error}</span>
        : !links ? <Skeleton className="mt-1 h-4 w-40" />
            : !links.length ? "Keep your notes and notebook the same"
                : `${links.length === 1 ? "1 vault" : `${links.length} vaults`} linked${unsynced ? `. ${unsynced === 1 ? "1 note" : `${unsynced} notes`} not synced` : ""}`

    return (
        <IntegrationCard logo={logo} name="Obsidian" summary={summary}
                        description="Keep a folder of Obsidian notes and a workspace's notebook the same. It syncs while Obsidian is open."
                        status={links?.length ? "connected" : undefined}
                        action={links ? (links.length ? "Manage" : "Set up") : undefined}
                        instead={error && !links ? <Button type="button" variant="outline" className="h-10" onClick={() => void load()}>Retry</Button> : undefined}>
            {links?.length && !adding ? (
                <>
                    <ul className="space-y-3">{links.map((link) => <LinkedFolder key={link.id} link={link} onChange={() => void load()} />)}</ul>
                    {free.length ? <Button type="button" className="h-10" onClick={() => setAdding(true)}>Connect another vault</Button>
                        : <p className="text-sm text-muted-foreground">Every workspace is linked to a vault. Make a new workspace to connect another.</p>}
                </>
            ) : (
                <ObsidianSetup setup={setup} onChange={change} links={links ?? []} free={free}
                               onLeave={links?.length ? () => setAdding(false) : undefined} />
            )}
        </IntegrationCard>
    )
}
