import { useCallback, useEffect, useState } from "react"
import { Mail, Plug } from "lucide-react"
import { toast } from "sonner"

import ObsidianCard from "@/components/ObsidianCard"
import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { getErrorMessage } from "@/lib/errors"
import IntegrationService from "@/services/integrationService"
import type { Integration, IntegrationPermissions } from "@/types/type.ts"

const STATUS = { disconnected: "Not connected", connected: "Connected", reconnect: "Reconnect needed" }

const PERMISSIONS: [keyof IntegrationPermissions, string, string][] = [
    ["find_events", "Find important events", "Looks through new mail for exams, deadlines and changes while StudyBuddy is open."],
    ["organise", "Organise and draft", "When you ask, archives, labels and marks mail, and writes replies for you to check."],
    ["send", "Send after I approve", "Adds a Send button to replies. Nothing is ever sent without you pressing it."],
]

function GmailCard({ gmail, onChange }: { gmail: Integration; onChange: (gmail: Integration | null) => void }) {
    const [busy, setBusy] = useState(false)
    const connected = gmail.status !== "disconnected"

    const run = async (work: () => Promise<void>, fallback: string) => {
        try {
            setBusy(true)
            await work()
        } catch (err) {
            toast.error(getErrorMessage(err, fallback))
        } finally {
            setBusy(false)
        }
    }

    const connect = (organise: boolean) => run(async () => {
        window.location.assign(await IntegrationService.connectUrl(organise))
    }, "We couldn't start connecting Gmail.")

    const change = (key: keyof IntegrationPermissions, on: boolean) => {
        if (key === "organise" && on && !gmail.can_organise) {
            if (window.confirm("Google has to allow this first. Continue to Google?")) void connect(true)
            return
        }
        void run(async () => onChange(await IntegrationService.setPermissions({ [key]: on })), "We couldn't change this.")
    }

    const disconnect = () => {
        if (!window.confirm("Disconnect Gmail? What was found in your mail and the list of actions are deleted. Calendar events and saved notes stay.")) return
        void run(async () => {
            const revoked = await IntegrationService.disconnect()
            if (revoked) toast.success("Gmail disconnected")
            else toast.warning("Disconnected here, but Google couldn't be told", {
                duration: 30_000, description: "Remove StudyBuddy in your Google account too.",
                action: { label: "Open Google", onClick: () => window.open("https://myaccount.google.com/connections", "_blank", "noopener") },
            })
            onChange(null)
        }, "We couldn't disconnect Gmail.")
    }

    return (
        <Card>
            <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2"><Mail className="size-5" aria-hidden="true" /> Gmail</CardTitle>
                    <Badge variant={gmail.status === "reconnect" ? "destructive" : "secondary"}>
                        {gmail.available ? STATUS[gmail.status] : "Not available"}
                    </Badge>
                </div>
                <CardDescription className="break-words">
                    {gmail.address ?? "Find exams and deadlines in your mail, and get help organising it and replying."}
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
                {gmail.available ? null : <p className="text-sm text-muted-foreground">Gmail hasn't been set up on this server yet.</p>}

                {gmail.status === "reconnect" ? (
                    <p className="text-sm">Google's permission has ended, so mail isn't being checked. Connect again to continue.</p>
                ) : null}

                {gmail.status === "connected" ? (
                    <fieldset className="space-y-4" disabled={busy}>
                        <legend className="mb-3 text-sm font-medium">What StudyBuddy may do</legend>
                        {PERMISSIONS.map(([key, label, help]) => (
                            <div key={key} className="flex items-start gap-3">
                                <Checkbox id={`gmail-${key}`} className="mt-0.5" checked={gmail.permissions[key]} aria-describedby={`gmail-${key}-help`}
                                          disabled={busy || (key === "send" && !gmail.permissions.organise)}
                                          onCheckedChange={(c) => change(key, c === true)} />
                                <div className="space-y-1">
                                    <label htmlFor={`gmail-${key}`} className="cursor-pointer text-sm font-medium">{label}</label>
                                    <p id={`gmail-${key}-help`} className="text-sm text-muted-foreground">{help}</p>
                                </div>
                            </div>
                        ))}
                        <p className="text-sm text-muted-foreground">
                            Google has one permission for organising and sending together. While "Send after I approve" is off, StudyBuddy itself blocks sending.
                        </p>
                    </fieldset>
                ) : null}

                <p className="text-sm text-muted-foreground">
                    To do this, the text of your mail is sent to the AI service StudyBuddy uses. StudyBuddy keeps short quotes from what it finds, not whole mails.
                </p>

                <div className="flex flex-wrap gap-2">
                    {gmail.available && gmail.status !== "connected" ? (
                        // Reconnecting asks for what was allowed before
                        <Button type="button" disabled={busy} onClick={() => void connect(gmail.can_organise)}>
                            {connected ? "Reconnect Gmail" : "Connect Gmail"}
                        </Button>
                    ) : null}
                    {connected ? <Button type="button" variant="outline" disabled={busy} onClick={disconnect}>Disconnect</Button> : null}
                </div>
            </CardContent>
        </Card>
    )
}

export default function Integrations() {
    const [items, setItems] = useState<Integration[] | null>(null)
    const [error, setError] = useState<string | null>(null)

    const load = useCallback(() => IntegrationService.list().then((found) => {
        setItems(found)
        setError(null)
    }, (err) => setError(getErrorMessage(err, "We couldn't load your integrations."))), [])
    useEffect(() => { void load() }, [load])

    return (
        <main className="w-full space-y-6">
            <PageHeader icon={Plug} title="Integrations" description="Connect other services to StudyBuddy, and choose what it may do." />
            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Integrations unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{error}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            ) : null}
            {!items && !error ? <Skeleton className="h-48 w-full max-w-2xl" /> : null}
            <div className="max-w-2xl space-y-6">
                {items?.map((item) => (
                    <GmailCard key={item.provider} gmail={item}
                               onChange={(next) => { if (next) setItems([next]); else void load() }} />
                ))}
                <ObsidianCard />
            </div>
        </main>
    )
}
