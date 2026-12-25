import { type FormEvent, useEffect, useRef, useState } from "react"
import { useLocation } from "react-router-dom"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { askText } from "@/lib/dialogs"
import { getErrorMessage } from "@/lib/errors"
import { WORKSPACES_UPDATED_EVENT } from "@/lib/events"
import WorkspaceService from "@/services/workspaceService"
import type { Workspace } from "@/types/type.ts"

const MAX_NAME = 60
const MAX_INSTRUCTIONS = 1000
const INSTRUCTIONS_HINT = "e.g. Explain at A-level, use SI units, answer in English."

function WorkspaceRow({ workspace }: { workspace: Workspace }) {
    const [name, setName] = useState(workspace.name)
    const [instructions, setInstructions] = useState(workspace.instructions)
    const [busy, setBusy] = useState(false)
    const changed = name.trim() !== workspace.name || instructions.trim() !== workspace.instructions
    const fieldId = `ws-${workspace.id}`

    const run = async (action: () => Promise<unknown>, done: string) => {
        setBusy(true)
        try {
            await action()
            toast.success(done)
        } catch (err) {
            toast.error(getErrorMessage(err, "That didn't work. Please try again."))
        } finally {
            setBusy(false)
        }
    }

    const save = (event: FormEvent) => {
        event.preventDefault()
        void run(() => WorkspaceService.update(workspace.id, { name: name.trim(), instructions }), "Workspace saved")
    }

    const remove = async () => {
        const typed = await askText({
            title: "Delete this workspace?",
            description: `This permanently deletes "${workspace.name}" and everything in it: its documents, chats, flashcards, quizzes, exam plans, notebook pages and favorites. This can't be undone.`,
            label: `Type ${workspace.name} to confirm`, mustMatch: workspace.name, action: "Delete workspace", destructive: true,
        })
        if (typed === null) return
        void run(() => WorkspaceService.remove(workspace.id), `Deleted ${workspace.name}`)
    }

    return (
        <li className="space-y-3 rounded-lg border p-4">
            <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-medium">{workspace.name}</h3>
                {workspace.is_default ? <Badge variant="secondary">Default</Badge> : null}
                {workspace.archived ? <Badge variant="outline">Archived</Badge> : null}
            </div>

            {workspace.archived ? (
                <p className="text-sm text-muted-foreground">Hidden from the switcher. Everything in it is kept until you delete it.</p>
            ) : (
                <form className="space-y-3" onSubmit={save}>
                    <label htmlFor={`${fieldId}-name`} className="block space-y-1.5 text-sm font-medium">
                        Name
                        <Input id={`${fieldId}-name`} value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} />
                    </label>
                    <label htmlFor={`${fieldId}-instructions`} className="block space-y-1.5 text-sm font-medium">
                        Instructions for the tutor
                        <Textarea
                            id={`${fieldId}-instructions`}
                            value={instructions}
                            maxLength={MAX_INSTRUCTIONS}
                            rows={3}
                            placeholder={INSTRUCTIONS_HINT}
                            aria-describedby={`${fieldId}-count`}
                            onChange={(e) => setInstructions(e.target.value)}
                        />
                        <span id={`${fieldId}-count`} className="block text-right text-xs font-normal text-muted-foreground">
                            {instructions.length}/{MAX_INSTRUCTIONS}
                        </span>
                    </label>
                    <Button type="submit" size="sm" disabled={!changed || !name.trim() || busy}>Save</Button>
                </form>
            )}

            {!workspace.is_default ? (
                <div className="flex flex-wrap gap-2 border-t pt-3">
                    {workspace.archived ? (
                        <>
                            <Button type="button" variant="outline" size="sm" disabled={busy}
                                    onClick={() => void run(() => WorkspaceService.update(workspace.id, { archived: false }), `Restored ${workspace.name}`)}>
                                Restore
                            </Button>
                            <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => void remove()}>
                                Delete permanently
                            </Button>
                        </>
                    ) : (
                        <Button type="button" variant="outline" size="sm" disabled={busy}
                                onClick={() => void run(() => WorkspaceService.update(workspace.id, { archived: true }), `Archived ${workspace.name}`)}>
                            Archive
                        </Button>
                    )}
                </div>
            ) : null}
        </li>
    )
}

export default function WorkspacesSettings() {
    const location = useLocation()
    const sectionRef = useRef<HTMLElement>(null)
    const newNameRef = useRef<HTMLInputElement>(null)
    const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null)
    const [newName, setNewName] = useState("")
    const [creating, setCreating] = useState(false)

    useEffect(() => {
        let active = true
        const load = () => {
            WorkspaceService.list()
                .then((all) => active && setWorkspaces(all))
                .catch((err) => active && toast.error(getErrorMessage(err, "Couldn't load your workspaces.")))
        }
        load()
        window.addEventListener(WORKSPACES_UPDATED_EVENT, load)
        return () => {
            active = false
            window.removeEventListener(WORKSPACES_UPDATED_EVENT, load)
        }
    }, [])

    useEffect(() => {
        if (location.hash !== "#workspaces") return
        sectionRef.current?.scrollIntoView({ block: "start" })
        if (new URLSearchParams(location.search).has("new-workspace")) newNameRef.current?.focus()
    }, [location.hash, location.search])

    const create = async (event: FormEvent) => {
        event.preventDefault()
        setCreating(true)
        try {
            const made = await WorkspaceService.create(newName.trim())
            setNewName("")
            toast.success(`Created ${made.name}. Switch to it from the sidebar.`)
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't create the workspace."))
        } finally {
            setCreating(false)
        }
    }

    return (
        <section id="workspaces" ref={sectionRef} className="scroll-mt-4">
            <Card>
                <CardHeader>
                    <CardTitle>Workspaces</CardTitle>
                    <CardDescription>
                        One per subject. Each keeps its own documents, chats, flashcards, quizzes and exam plans, and the
                        tutor follows its instructions. Daily limits are shared across all of them.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                    <form className="flex max-w-md gap-2" onSubmit={create}>
                        <label htmlFor="new-workspace-name" className="sr-only">New workspace name</label>
                        <Input id="new-workspace-name" ref={newNameRef} value={newName} maxLength={MAX_NAME}
                               placeholder="New workspace, e.g. Biology" onChange={(e) => setNewName(e.target.value)} />
                        <Button type="submit" disabled={!newName.trim() || creating}>Create</Button>
                    </form>

                    {workspaces === null ? (
                        <Skeleton className="h-40 w-full" />
                    ) : (
                        <ul className="space-y-3">
                            {/* Keyed on the saved values so a row resets after its own save or another tab's */}
                            {workspaces.map((w) => <WorkspaceRow key={`${w.id}:${w.name}:${w.instructions}:${w.archived}`} workspace={w} />)}
                        </ul>
                    )}
                </CardContent>
            </Card>
        </section>
    )
}
