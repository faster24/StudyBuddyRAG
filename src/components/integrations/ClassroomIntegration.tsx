import { useState } from "react"
import { toast } from "sonner"

import logo from "@/assets/logos/google-classroom.svg"
import IntegrationCard from "@/components/integrations/IntegrationCard"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Select } from "@/components/ui/select"
import { sayDisconnected } from "@/lib/disconnected"
import { confirm } from "@/lib/dialogs"
import { getErrorMessage } from "@/lib/errors"
import IntegrationService from "@/services/integrationService"
import type { ClassroomConnection, ClassroomSettings } from "@/types/type.ts"

const ACTIONS = { disconnected: "Set up", connected: "Manage", reconnect: "Reconnect" } as const
const REMIND: [ClassroomSettings["remind_minutes"], string][] = [[0, "Off"], [60, "1 hour before"], [1440, "1 day before"], [2880, "2 days before"]]

export default function ClassroomIntegration({ classroom, onChange }: { classroom: ClassroomConnection; onChange: () => void }) {
    const [busy, setBusy] = useState(false)
    const { status, available, settings } = classroom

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

    const connect = () => run(async () => {
        window.location.assign(await IntegrationService.classroomUrl())
    }, "We couldn't start connecting Google Classroom.")

    const change = async (changes: Partial<ClassroomSettings>) => {
        if (changes.announcements && !classroom.can_announce) {
            if (await confirm({ title: "Continue to Google?", description: "Google has to allow this first.", action: "Continue to Google" })) void connect()
            return
        }
        void run(async () => {
            await IntegrationService.setClassroom(changes)
            onChange()
        }, "We couldn't change this.")
    }

    const disconnect = async () => {
        if (!(await confirm({
            title: "Disconnect Google Classroom?", description: "The homework and announcements copied here are deleted. Nothing changes in Classroom.", action: "Disconnect", destructive: true,
        }))) return
        void run(async () => {
            sayDisconnected("Google Classroom", await IntegrationService.disconnect("classroom"))
            onChange()
        }, "We couldn't disconnect Google Classroom.")
    }

    const summary = !available && status === "disconnected" ? "Not set up on this server yet"
        : status === "reconnect" ? "Google's permission has ended"
            : classroom.address ?? "See homework and due dates here"

    return (
        <IntegrationCard logo={logo} name="Google Classroom" summary={summary}
                        description="See your homework, due dates and teachers' announcements in StudyBuddy."
                        status={status === "disconnected" ? undefined : status}
                        action={!available && status === "disconnected" ? undefined : ACTIONS[status]}>
            {!available ? <p className="text-sm">Google Classroom isn't set up on this server any more, so homework isn't being updated.</p> : null}
            {available && status === "reconnect" ? (
                <p className="text-sm">Google's permission has ended, so homework isn't being updated. Connect again to continue.</p>
            ) : null}

            {status === "connected" ? (
                <fieldset className="space-y-5" disabled={busy}>
                    <legend className="sr-only">Settings</legend>
                    <div className="space-y-2">
                        <label htmlFor="classroom-remind" className="block text-sm font-medium">Remind me about homework</label>
                        <Select id="classroom-remind" value={settings.remind_minutes} disabled={busy} aria-describedby="classroom-remind-help"
                                onChange={(e) => void change({ remind_minutes: Number(e.target.value) as ClassroomSettings["remind_minutes"] })}>
                            {REMIND.map(([minutes, label]) => <option key={minutes} value={minutes}>{label}</option>)}
                        </Select>
                        <p id="classroom-remind-help" className="text-sm text-muted-foreground">Only while StudyBuddy is open, and not for work you've handed in.</p>
                    </div>
                    <div className="flex items-start gap-3">
                        <Checkbox id="classroom-announcements" className="mt-0.5" checked={settings.announcements} disabled={busy}
                                  aria-describedby="classroom-announcements-help" onCheckedChange={(c) => void change({ announcements: c === true })} />
                        <div className="space-y-1">
                            <label htmlFor="classroom-announcements" className="cursor-pointer text-sm font-medium">Show announcements</label>
                            <p id="classroom-announcements-help" className="text-sm text-muted-foreground">Your teachers' posts from the last 30 days.</p>
                        </div>
                    </div>
                </fieldset>
            ) : null}

            <p className="text-sm text-muted-foreground">
                StudyBuddy only reads. It can't hand in or change anything, doesn't ask Google for your marks, and doesn't send your classes to the AI service.
            </p>
            {status === "disconnected" ? <p className="text-sm text-muted-foreground">With a school account, your school may have to allow StudyBuddy first.</p> : null}

            <div className="flex flex-wrap gap-2">
                {available && status !== "connected" ? (
                    <Button type="button" disabled={busy} onClick={() => void connect()}>
                        {status === "reconnect" ? "Reconnect Google Classroom" : "Connect Google Classroom"}
                    </Button>
                ) : null}
                {status !== "disconnected" ? <Button type="button" variant="outline" disabled={busy} onClick={() => void disconnect()}>Disconnect</Button> : null}
            </div>
        </IntegrationCard>
    )
}
