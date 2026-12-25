import { useState } from "react"
import { Mail } from "lucide-react"
import { toast } from "sonner"

import IntegrationCard from "@/components/integrations/IntegrationCard"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { getErrorMessage } from "@/lib/errors"
import IntegrationService from "@/services/integrationService"
import type { Integration, IntegrationPermissions } from "@/types/type.ts"

const ACTIONS = { disconnected: "Set up", connected: "Manage", reconnect: "Reconnect" } as const

const PERMISSIONS: [keyof IntegrationPermissions, string, string][] = [
    ["find_events", "Find important events", "Looks for exams, deadlines and changes in new mail."],
    ["organise", "Organise and draft", "Archives, labels and drafts replies when you ask."],
    ["send", "Send after I approve", "Adds a Send button; nothing goes out unless you press it. Google allows organising and sending together, so while this is off StudyBuddy blocks sending itself."],
]

export default function GmailIntegration({ gmail, onChange }: { gmail: Integration; onChange: (gmail: Integration | null) => void }) {
    const [busy, setBusy] = useState(false)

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

    const { status, available } = gmail
    const summary = !available && status === "disconnected" ? "Not set up on this server yet"
        : status === "reconnect" ? "Google's permission has ended"
            : gmail.address ?? "Find exams and deadlines in your mail"

    return (
        <IntegrationCard icon={Mail} name="Gmail" summary={summary}
                        description="Find exams and deadlines in your mail, and get help organising it and replying."
                        status={status === "disconnected" ? undefined : status}
                        action={!available && status === "disconnected" ? undefined : ACTIONS[status]}>
            {!available ? <p className="text-sm">Gmail isn't set up on this server any more, so mail isn't being checked.</p> : null}
            {available && status === "reconnect" ? (
                <p className="text-sm">Google's permission has ended, so mail isn't being checked. Connect again to continue.</p>
            ) : null}

            {status === "connected" ? (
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
                </fieldset>
            ) : null}

            <p className="text-sm text-muted-foreground">
                Your mail's text is sent to the AI service StudyBuddy uses. StudyBuddy keeps short quotes from what it finds, not whole mails.
            </p>

            <div className="flex flex-wrap gap-2">
                {available && status !== "connected" ? (
                    // Reconnecting asks for what was allowed before
                    <Button type="button" className="h-10" disabled={busy} onClick={() => void connect(gmail.can_organise)}>
                        {status === "reconnect" ? "Reconnect Gmail" : "Connect Gmail"}
                    </Button>
                ) : null}
                {status !== "disconnected" ? <Button type="button" variant="outline" className="h-10" disabled={busy} onClick={disconnect}>Disconnect</Button> : null}
            </div>
        </IntegrationCard>
    )
}
