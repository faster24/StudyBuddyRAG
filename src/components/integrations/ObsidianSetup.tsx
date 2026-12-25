import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import type { Setup } from "@/components/integrations/setup"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { getErrorMessage } from "@/lib/errors"
import { canInstall, installPlugin, openLink } from "@/lib/obsidianInstall"
import ObsidianService from "@/services/obsidianService"
import type { ObsidianLink, Workspace } from "@/types/type.ts"

const TITLES = { 1: "Install the plugin", 2: "Choose a workspace", 3: "Finish in Obsidian" }

type ObsidianSetupProps = {
    setup: Setup
    onChange: (changes: Partial<Setup>) => void
    links: ObsidianLink[]
    // Workspaces with no vault yet
    free: Workspace[]
    // Back from the first step, when there's a list of vaults to go back to
    onLeave?: () => void
}

export default function ObsidianSetup({ setup, onChange, links, free, onLeave }: ObsidianSetupProps) {
    const [busy, setBusy] = useState(false)
    const heading = useRef<HTMLHeadingElement>(null)

    const workspace = free.find((w) => w.id === setup.workspace) ?? free[0]
    // A code belongs to one workspace, and is used up once that's linked
    const code = setup.code && setup.code.workspace === workspace?.id ? setup.code.text : null
    const installed = links.some((link) => link.vault === setup.installed?.vault) ? null : setup.installed
    const step = setup.step === 3 && !code ? 2 : setup.step

    const shown = useRef(step)
    useEffect(() => {
        if (shown.current === step) return
        shown.current = step
        heading.current?.focus()
    }, [step])

    const install = async () => {
        try {
            setBusy(true)
            // First, because the browser only opens it right after a click
            const vault = await window.showDirectoryPicker!({ id: "obsidian-vault", mode: "readwrite" })
            onChange({ installed: { vault: vault.name, ...await installPlugin(vault) } })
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
            onChange({ step: 3, workspace: workspace.id, code: { workspace: workspace.id, text: await ObsidianService.newCode(workspace.id) } })
        } catch (err) {
            toast.error(getErrorMessage(err, "We couldn't make a code."))
        } finally {
            setBusy(false)
        }
    }

    const copy = () => navigator.clipboard.writeText(code ?? "").then(() => toast.success("Code copied"), () => toast.error("Couldn't copy. Select the code and copy it yourself."))

    const back = step === 1 ? onLeave : () => onChange({ step: step === 3 ? 2 : 1 })
    const backButton = back ? <Button type="button" variant="ghost" className="h-10" disabled={busy} onClick={back}>Back</Button> : null

    if (!workspace) return <p className="text-sm text-muted-foreground">Every workspace is linked to a vault. Make a new workspace to connect another.</p>
    return (
        <section className="space-y-4 text-sm">
            <div>
                <p className="text-muted-foreground">Step {step} of 3</p>
                <h3 ref={heading} tabIndex={-1} className="text-base font-semibold focus:outline-none">{TITLES[step]}</h3>
            </div>

            {step === 1 ? (
                <>
                    {canInstall() ? (
                        <>
                            <p>Pick your vault, the folder that holds your notes. StudyBuddy puts the plugin in it.</p>
                            <Button type="button" className="h-10" variant={installed ? "outline" : "default"} disabled={busy} onClick={() => void install()}>
                                {busy ? <Spinner className="h-4 w-4" /> : null}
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
                            <ol className="list-decimal space-y-2 pl-5">
                                <li>Download <a className="text-primary underline" href="/obsidian-plugin/studybuddy-sync.zip" download>the plugin</a>.</li>
                                <li>In Obsidian's settings, open Community plugins, click the folder icon and extract the zip there.</li>
                                <li>Restart Obsidian and turn on StudyBuddy Sync in the same place.</li>
                            </ol>
                            <p className="text-muted-foreground">Chrome and Edge on a computer can do this for you.</p>
                        </>
                    )}
                    <div className="flex flex-wrap gap-2 border-t pt-4">
                        {backButton}
                        <Button type="button" className="h-10" variant={installed || !canInstall() ? "default" : "outline"} disabled={busy} onClick={() => onChange({ step: 2 })}>
                            {installed || !canInstall() ? "Next" : "Already installed"}
                        </Button>
                    </div>
                </>
            ) : null}

            {step === 2 ? (
                <>
                    <div className="space-y-2">
                        <label htmlFor="obsidian-workspace">Which notebook should your notes sync with?</label>
                        <select id="obsidian-workspace" value={workspace.id} disabled={busy} className="h-10 w-full rounded-md border border-input bg-card px-3 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                onChange={(e) => onChange({ workspace: e.target.value })}>
                            {free.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                        </select>
                    </div>
                    <div className="flex flex-wrap gap-2 border-t pt-4">
                        {backButton}
                        <Button type="button" className="h-10" disabled={busy} onClick={() => void getCode()}>{busy ? <Spinner className="h-4 w-4" /> : null} Next</Button>
                    </div>
                </>
            ) : null}

            {step === 3 && code ? (
                <>
                    <p>Choose a folder in the plugin's settings and connect. You'll see what will happen before anything is copied.</p>
                    <Button asChild className="h-10"><a href={openLink(code, installed?.vault)}>Open in Obsidian</a></Button>
                    <details>
                        <summary className="cursor-pointer py-2 font-medium">Nothing happens?</summary>
                        <div className="space-y-2">
                            <p>Paste this code in Obsidian's settings, under StudyBuddy Sync. It works once, for 10 minutes. Don't share it.</p>
                            <div className="flex gap-2">
                                <Input readOnly value={code} aria-label="Code for Obsidian" className="h-10 font-mono text-xs" onFocus={(e) => e.target.select()} />
                                <Button type="button" variant="outline" className="h-10" onClick={() => void copy()}>Copy</Button>
                            </div>
                            <Button type="button" variant="outline" className="h-10" disabled={busy} onClick={() => void getCode()}>Get a new code</Button>
                        </div>
                    </details>
                    <div className="border-t pt-4">{backButton}</div>
                </>
            ) : null}
        </section>
    )
}
