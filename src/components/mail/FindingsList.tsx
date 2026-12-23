import { useState } from "react"
import { BookPlus, CalendarPlus, Check, X } from "lucide-react"
import { toast } from "sonner"

import { useChoice } from "@/components/calendar/ChoiceSheet"
import EventSheet from "@/components/calendar/EventSheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getErrorMessage } from "@/lib/errors"
import { TIMEZONE } from "@/lib/events"
import { eventFrom } from "@/lib/mail"
import CalendarService from "@/services/calendarService"
import MailService from "@/services/mailService"
import type { MailFinding, StudentCalendar } from "@/types/type.ts"

const KINDS = { exam: "Exam", deadline: "Deadline", class: "Class", event: "Event" }

const when = (f: MailFinding) => {
    const start = new Date(`${f.day}T${f.start ?? "00:00"}`)
    const day = start.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })
    return f.start ? `${day}, ${start.toLocaleTimeString(undefined, { timeStyle: "short" })}` : day
}

type Props = { findings: MailFinding[]; onChange: () => void }

export default function FindingsList({ findings, onChange }: Props) {
    const { ask, sheet } = useChoice()
    const [adding, setAdding] = useState<{ finding: MailFinding; calendars: StudentCalendar[] } | null>(null)
    const [busy, setBusy] = useState<string | null>(null)

    const run = async (f: MailFinding, work: () => Promise<void>, fallback: string) => {
        try {
            setBusy(f.id)
            await work()
        } catch (err) {
            toast.error(getErrorMessage(err, fallback))
        } finally {
            setBusy(null)
        }
    }

    const add = (f: MailFinding) => run(f, async () => {
        setAdding({ finding: f, calendars: await CalendarService.calendars() })
    }, "We couldn't open your calendars.")

    const added = (f: MailFinding) => {
        setAdding(null)
        toast.success("Added to your calendar")
        void run(f, async () => {
            await MailService.updateFinding(f.id, { in_calendar: true })
            onChange()
        }, "It's in your calendar, but this list couldn't be updated.")
    }

    const save = (f: MailFinding) => run(f, async () => {
        await MailService.saveToKnowledgeBase(f.id)
        toast.success("Saved to this workspace's knowledge base")
        onChange()
    }, "We couldn't save this.")

    const dismiss = (f: MailFinding) => run(f, async () => {
        await MailService.updateFinding(f.id, { dismissed: true })
        onChange()
        toast("Dismissed", { action: { label: "Undo", onClick: () => {
            void run(f, async () => { await MailService.updateFinding(f.id, { dismissed: false }); onChange() }, "We couldn't bring it back.")
        } } })
    }, "We couldn't dismiss this.")

    return (
        <>
            <ul className="space-y-3">
                {findings.map((f) => (
                    <li key={f.id} className="space-y-3 rounded-lg border bg-card p-4">
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="min-w-0 break-words font-medium">{f.title}</h3>
                                <Badge variant="secondary">{KINDS[f.kind]}</Badge>
                                {f.change ? <Badge variant="outline">Change</Badge> : null}
                            </div>
                            <p className="text-sm">{when(f)}{f.location ? ` · ${f.location}` : ""}</p>
                            <p className="break-words text-sm text-muted-foreground">From {f.sender}: {f.subject}</p>
                            <blockquote className="break-words border-l-2 pl-3 text-sm text-muted-foreground">{f.quote}</blockquote>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {f.in_calendar ? (
                                <span className="flex items-center gap-1 text-sm text-muted-foreground"><Check className="size-4" aria-hidden="true" /> In your calendar</span>
                            ) : (
                                <Button type="button" size="sm" disabled={busy === f.id} aria-label={`Add ${f.title} to calendar`} onClick={() => void add(f)}>
                                    <CalendarPlus aria-hidden="true" /> Add to calendar
                                </Button>
                            )}
                            {f.in_knowledge_base ? (
                                <span className="flex items-center gap-1 text-sm text-muted-foreground"><Check className="size-4" aria-hidden="true" /> In your knowledge base</span>
                            ) : (
                                <Button type="button" size="sm" variant="outline" disabled={busy === f.id} aria-label={`Save ${f.title} to knowledge base`} onClick={() => void save(f)}>
                                    <BookPlus aria-hidden="true" /> Save to knowledge base
                                </Button>
                            )}
                            <Button type="button" size="sm" variant="ghost" disabled={busy === f.id} aria-label={`Dismiss ${f.title}`} onClick={() => void dismiss(f)}>
                                <X aria-hidden="true" /> Dismiss
                            </Button>
                        </div>
                    </li>
                ))}
            </ul>
            {adding ? (
                <EventSheet event={eventFrom(adding.finding, adding.calendars[0].id, TIMEZONE)} calendars={adding.calendars} ask={ask}
                            onClose={() => setAdding(null)} onSaved={() => added(adding.finding)} />
            ) : null}
            {sheet}
        </>
    )
}
