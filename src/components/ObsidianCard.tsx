import { useCallback, useEffect, useState } from "react"
import { Gem } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { getErrorMessage } from "@/lib/errors"
import { canInstall, installPlugin, openLink } from "@/lib/obsidianInstall"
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

    const disconnect = () => {
        if (window.confirm(`Disconnect "${link.workspace_name}" from Obsidian? Your notes and pages stay, but stop syncing.`)) {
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
                        Answers, quizzes and flashcards can use and cite them. Their text is sent to the AI service StudyBuddy uses. Turning this on takes effect at the next sync.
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
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={disconnect}>Disconnect</Button>
        </li>
    )
}

export default function ObsidianCard() {
    const [links, setLinks] = useState<ObsidianLink[] | null>(null)
    const [workspaces, setWorkspaces] = useState<Workspace[]>([])
    const [error, setError] = useState<string | null>(null)
    const [chosen, setChosen] = useState("")
    const [made, setMade] = useState<{ workspace: string; code: string } | null>(null)
    const [busy, setBusy] = useState(false)
    const [install, setInstall] = useState<{ vault: string; enabled: boolean } | null>(null)

    const load = useCallback(() => Promise.all([ObsidianService.list(), WorkspaceService.list()]).then(([found, all]) => {
        setLinks(found)
        setWorkspaces(all)
        setError(null)
    }, (err) => setError(getErrorMessage(err, "We couldn't load your Obsidian folders."))), [])
    useEffect(() => {
        void load()
        // Back from Obsidian: show the new link
        window.addEventListener("focus", load)
        return () => window.removeEventListener("focus", load)
    }, [load])

    const free = workspaces.filter((w) => !w.archived && !links?.some((link) => link.workspace_id === w.id))
    const workspace = free.find((w) => w.id === chosen) ?? free[0]
    // Once connected, the used code and the vault it went to are done with
    const code = made && made.workspace === workspace?.id ? made.code : null
    const installed = links?.some((link) => link.vault === install?.vault) ? null : install

    const runInstall = async () => {
        try {
            setBusy(true)
            // First, because the browser only opens it right after a click
            const vault = await window.showDirectoryPicker!({ id: "obsidian-vault", mode: "readwrite" })
            setInstall({ vault: vault.name, ...await installPlugin(vault) })
        } catch (err) {
            // Closed without choosing a folder
            if (err instanceof DOMException && err.name === "AbortError") return
            toast.error(getErrorMessage(err, "We couldn't install the plugin."))
        } finally {
            setBusy(false)
        }
    }

    const getCode = async () => {
        try {
            setBusy(true)
            setMade({ workspace: workspace.id, code: await ObsidianService.newCode(workspace.id) })
        } catch (err) {
            toast.error(getErrorMessage(err, "We couldn't make a code."))
        } finally {
            setBusy(false)
        }
    }

    const copy = () => navigator.clipboard.writeText(code ?? "").then(() => toast.success("Code copied"), () => toast.error("Couldn't copy. Select the code and copy it yourself."))

    return (
        <Card>
            <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2"><Gem className="size-5" aria-hidden="true" /> Obsidian</CardTitle>
                    {links ? <Badge variant="secondary">{links.length ? "Connected" : "Not connected"}</Badge> : null}
                </div>
                <CardDescription>Keep a folder of Obsidian notes and a workspace's notebook the same. Edit on either side; it syncs while Obsidian is open.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
                {error ? (
                    <div className="space-y-2 text-sm">
                        <p className="text-destructive">{error}</p>
                        <Button type="button" size="sm" variant="outline" onClick={() => void load()}>Retry</Button>
                    </div>
                ) : null}
                {!links && !error ? <Skeleton className="h-24 w-full" /> : null}
                {links?.length ? <ul className="space-y-3">{links.map((link) => <LinkedFolder key={link.id} link={link} onChange={() => void load()} />)}</ul> : null}
                {links && workspace ? (
                    <div className="space-y-4">
                        <h3 className="text-sm font-medium">{links.length ? "Connect another vault" : "Connect a vault"}</h3>
                        <ol className="list-decimal space-y-4 pl-5 text-sm">
                            <li className="space-y-2">
                                {canInstall() ? (
                                    <>
                                        <p>Install the plugin in your vault, the folder that holds your notes. Skip this if the vault already has it.</p>
                                        <Button type="button" variant={installed ? "outline" : "default"} disabled={busy} onClick={() => void runInstall()}>
                                            {installed ? "Install in another vault" : "Install in Obsidian"}
                                        </Button>
                                        <div role="status">
                                            {installed ? (
                                                <p>
                                                    <span className="font-medium">Installed in {installed.vault}.</span> Now restart Obsidian.{" "}
                                                    {installed.enabled
                                                        ? "If you've never used community plugins in this vault, turn them on in Settings, under Community plugins."
                                                        : "Then turn on StudyBuddy Sync in Settings, under Community plugins."}
                                                </p>
                                            ) : null}
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <p>
                                            Download <a className="text-primary underline" href="/obsidian-plugin/studybuddy-sync.zip" download>the plugin</a>. In Obsidian's settings, open
                                            Community plugins, click the folder icon and extract the zip there. Then restart Obsidian and turn on StudyBuddy Sync in the same place.
                                        </p>
                                        <p className="text-muted-foreground">Chrome and Edge on a computer can install it for you. Skip this if the vault already has it.</p>
                                    </>
                                )}
                            </li>
                            <li className="space-y-2">
                                <Label htmlFor="obsidian-workspace">Choose the workspace to sync with, and get a code.</Label>
                                <div className="flex flex-wrap gap-2">
                                    <select id="obsidian-workspace" value={workspace.id} className="h-9 min-w-0 max-w-full rounded-md border border-input bg-card px-3 text-sm"
                                            onChange={(e) => { setChosen(e.target.value); setMade(null) }}>
                                        {free.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                                    </select>
                                    <Button type="button" variant={code ? "outline" : "default"} disabled={busy} onClick={() => void getCode()}>{code ? "Get a new code" : "Get a code"}</Button>
                                </div>
                                {code ? (
                                    <div className="space-y-1">
                                        <div className="flex gap-2">
                                            <Input readOnly value={code} aria-label="Code for Obsidian" className="font-mono text-xs" onFocus={(e) => e.target.select()} />
                                            <Button type="button" variant="outline" onClick={() => void copy()}>Copy</Button>
                                        </div>
                                        <p className="text-muted-foreground">Works once, for 10 minutes. Don't share it.</p>
                                    </div>
                                ) : null}
                            </li>
                            <li className="space-y-2">
                                <p>Open the plugin's settings with the code filled in, and choose a folder there. You'll see what will happen before anything is copied.</p>
                                {code ? (
                                    <>
                                        <Button asChild><a href={openLink(code, installed?.vault)}>Open in Obsidian</a></Button>
                                        <p className="text-muted-foreground">Nothing happens? Copy the code and paste it in Obsidian's settings, under StudyBuddy Sync.</p>
                                    </>
                                ) : null}
                            </li>
                        </ol>
                    </div>
                ) : null}
            </CardContent>
        </Card>
    )
}
