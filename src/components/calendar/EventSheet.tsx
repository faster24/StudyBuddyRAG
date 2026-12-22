import { type FormEvent, type ReactNode, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import { type Ask, SCOPE_LABELS } from "@/components/calendar/ChoiceSheet"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { addDays, between, followStart, saveChoices, shift, weekdayOf } from "@/lib/calendar"
import { getErrorMessage } from "@/lib/errors"
import { TIMEZONE } from "@/lib/events"
import CalendarService from "@/services/calendarService"
import NotebookService from "@/services/notebookService"
import type { CalendarEvent, CalendarEventFields, CalendarRepeat, ChangeScope, NotebookPageSummary, StudentCalendar } from "@/types/type.ts"

const SELECT = "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const UNITS = { daily: ["day", "days"], weekly: ["week", "weeks"], monthly: ["month", "months"] }
const REMINDERS: [number, string][] = [[0, "When it starts"], [5, "5 minutes before"], [10, "10 minutes before"], [30, "30 minutes before"], [60, "1 hour before"], [1440, "1 day before"]]
const DAY_REMINDERS: [number, string][] = [[0, "9:00 that day"], [1440, "9:00 the day before"]]
const MAX_REMINDERS = 3

const Field = ({ label, id, children }: { label: string; id: string; children: ReactNode }) => (
    <div className="space-y-2">
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        {children}
    </div>
)

const fieldsOf = (e: CalendarEventFields): CalendarEventFields => ({
    calendar_id: e.calendar_id, title: e.title, location: e.location, notes: e.notes, page_id: e.page_id, all_day: e.all_day,
    start: e.start, end: e.end, timezone: e.timezone, repeat: e.repeat, reminders: e.reminders,
})

function RepeatFields({ start, repeat, onChange }: { start: string; repeat: CalendarRepeat | null; onChange: (repeat: CalendarRepeat | null) => void }) {
    const setFreq = (freq: string) => onChange(freq === "none" ? null : {
        interval: 1, until: null, count: null, ...repeat, freq: freq as CalendarRepeat["freq"], weekdays: freq === "weekly" ? [weekdayOf(start)] : [],
    })
    const set = (changes: Partial<CalendarRepeat>) => { if (repeat) onChange({ ...repeat, ...changes }) }
    const ends = repeat?.until != null ? "until" : repeat?.count != null ? "count" : "never"
    const dayOfMonth = Number(start.slice(8, 10))

    return (
        <div className="space-y-3">
            <Field label="Repeat" id="event-repeat">
                <select id="event-repeat" className={SELECT} value={repeat?.freq ?? "none"} onChange={(e) => setFreq(e.target.value)}>
                    <option value="none">Doesn't repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                </select>
            </Field>
            {repeat ? (
                <div className="space-y-3 rounded-lg border p-3">
                    <div className="flex items-center gap-2 text-sm">
                        <label htmlFor="event-interval">Every</label>
                        <Input id="event-interval" type="number" className="w-20" min={1} max={99} required
                               value={repeat.interval || ""} onChange={(e) => set({ interval: e.target.valueAsNumber || 0 })} />
                        {UNITS[repeat.freq][repeat.interval === 1 ? 0 : 1]}
                    </div>
                    {repeat.freq === "weekly" ? (
                        <fieldset className="flex flex-wrap gap-x-3 gap-y-2">
                            <legend className="mb-2 text-sm">On</legend>
                            {WEEKDAYS.map((name, d) => (
                                <label key={name} htmlFor={`event-weekday-${d}`} className="flex cursor-pointer items-center gap-1.5 text-sm">
                                    <Checkbox id={`event-weekday-${d}`} checked={repeat.weekdays.includes(d)}
                                              onCheckedChange={(c) => set({ weekdays: c === true ? [...repeat.weekdays, d].sort() : repeat.weekdays.filter((x) => x !== d) })} />
                                    {name}
                                </label>
                            ))}
                        </fieldset>
                    ) : null}
                    {repeat.freq === "monthly" && dayOfMonth > 28 ? (
                        <p className="text-sm text-muted-foreground">Months without a day {dayOfMonth} are skipped.</p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                        <label htmlFor="event-ends">Ends</label>
                        <select id="event-ends" className={`${SELECT} w-auto`} value={ends} onChange={(e) => set({
                            until: e.target.value === "until" ? addDays(start.slice(0, 10), 90) : null, count: e.target.value === "count" ? 10 : null,
                        })}>
                            <option value="never">Never</option>
                            <option value="until">On a date</option>
                            <option value="count">After a number of times</option>
                        </select>
                        {ends === "until" ? (
                            <Input type="date" aria-label="Last day" className="w-auto" required min={start.slice(0, 10)} max="2099-12-31"
                                   value={repeat.until ?? ""} onChange={(e) => set({ until: e.target.value })} />
                        ) : null}
                        {ends === "count" ? (
                            <Input type="number" aria-label="Number of times" className="w-24" min={1} max={500} required
                                   value={repeat.count || ""} onChange={(e) => set({ count: e.target.valueAsNumber || 0 })} />
                        ) : null}
                    </div>
                </div>
            ) : null}
        </div>
    )
}

function PageLink({ event, pageId, onChange }: { event: CalendarEvent | null; pageId: string | null; onChange: (id: string | null) => void }) {
    const [pages, setPages] = useState<NotebookPageSummary[] | null>(null)
    const [failed, setFailed] = useState(false)
    useEffect(() => {
        let stopped = false
        NotebookService.list().then((p) => { if (!stopped) setPages(p) }, () => { if (!stopped) setFailed(true) })
        return () => { stopped = true }
    }, [])

    const here = pages?.some((p) => p.id === pageId)
    const linked = event?.page && event.page_id === pageId ? event.page : null
    let note: ReactNode = null
    if (failed) note = "Couldn't load your notebook pages. The link stays as it is."
    else if (pageId && here) note = <Button asChild variant="outline" size="sm"><Link to={`/notebook/${encodeURIComponent(pageId)}`}>Open notes</Link></Button>
    else if (pageId && pages && linked) note = `This page is in your ${linked.workspace_name} workspace. Switch to it to open the page.`
    else if (pageId && pages) note = "This page is no longer available."

    return (
        <Field label="Notebook page" id="event-page">
            <select id="event-page" className={SELECT} value={pageId ?? ""} disabled={pages === null} onChange={(e) => onChange(e.target.value || null)}>
                <option value="">None</option>
                {pageId && !here ? <option value={pageId}>{linked?.title || (linked || !pages ? "Linked page" : "Deleted page")}</option> : null}
                {pages?.map((p) => <option key={p.id} value={p.id}>{p.title || "Untitled"}</option>)}
            </select>
            {note ? <div className="text-sm text-muted-foreground">{note}</div> : null}
        </Field>
    )
}

type Props = {
    // An occurrence to change, or the starting values of a new event
    event: CalendarEvent | CalendarEventFields
    calendars: StudentCalendar[]
    ask: Ask
    onClose: () => void
    onSaved: () => void
}

export default function EventSheet({ event, calendars, ask, onClose, onSaved }: Props) {
    const saved = "id" in event ? event : null
    const [form, setForm] = useState(() => fieldsOf(event))
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const set = (changes: Partial<CalendarEventFields>) => {
        setError(null)
        setForm((f) => ({ ...f, ...changes }))
    }

    const setStart = (start: string) => setForm((f) => {
        // The browser gives "" while a date is half typed
        if (!start || !f.start || !f.end) return { ...f, start }
        return { ...f, start, end: shift(f.end, between(f.start, start)), repeat: followStart(f.repeat, f.start, start) }
    })
    const setAllDay = (all_day: boolean) => {
        const [first, last] = [form.start.slice(0, 10), form.end.slice(0, 10)]
        if (!first || !last) return
        set(all_day ? { all_day, start: first, end: addDays(last, 1), reminders: form.reminders.filter((m) => m === 0 || m === 1440) }
            : { all_day, start: `${first}T09:00`, end: `${addDays(last, -1)}T10:00` })
    }
    const setReminder = (minutes: number, on: boolean) => {
        set({ reminders: on ? [...form.reminders, minutes].sort((a, b) => a - b) : form.reminders.filter((m) => m !== minutes) })
        // Only asked here, where the student has just said they want one
        if (on && "Notification" in window && Notification.permission === "default") void Notification.requestPermission()
    }

    const close = () => {
        if (!busy && (JSON.stringify(form) === JSON.stringify(fieldsOf(event)) || window.confirm("Close without saving your changes?"))) onClose()
    }

    const run = async (work: () => Promise<void>, fallback: string) => {
        try {
            setBusy(true)
            await work()
            onSaved()
        } catch (err) {
            toast.error(getErrorMessage(err, fallback))
            setBusy(false)
        }
    }

    const askScope = async (title: string, scopes: ChangeScope[]) => scopes.length === 1 && scopes[0] === "all" ? "all" : await ask({
        title, description: scopes.includes("this") && scopes.length === 1
            ? "It repeats on several days, so only this one can move to another day."
            : "This event repeats. Which ones do you mean?",
        choices: scopes.map((s) => ({ value: s, label: SCOPE_LABELS[s] })),
    }) as ChangeScope | null

    const save = async (e: FormEvent) => {
        e.preventDefault()
        if (form.end < form.start || (form.all_day && form.end === form.start)) return setError("The event has to end after it starts.")
        if (form.repeat?.freq === "weekly" && !form.repeat.weekdays.length) return setError("Choose at least one day of the week.")
        if (!saved) return run(() => CalendarService.create(form), "Couldn't add the event.")
        const { scopes, repeat } = saveChoices(saved, form)
        const scope = await askScope("Save changes", scopes)
        if (scope) await run(() => CalendarService.update(saved, scope, { ...form, repeat }), "Couldn't save the event.")
    }

    const remove = async () => {
        if (!saved) return
        const scope = saved.repeat ? await askScope("Delete event", ["this", "following", "all"]) : window.confirm(`Delete "${saved.title}"?`) ? "all" : null
        if (scope) await run(() => CalendarService.remove(saved, scope), "Couldn't delete the event.")
    }

    const type = form.all_day ? "date" : "datetime-local"
    const [min, max] = form.all_day ? ["2000-01-01", "2099-12-30"] : ["2000-01-01T00:00", "2099-12-30T23:59"]

    return (
        <Sheet open onOpenChange={(open) => { if (!open) close() }}>
            <SheetContent className="w-full overflow-y-auto sm:max-w-md">
                <SheetHeader>
                    <SheetTitle>{saved ? "Event" : "New event"}</SheetTitle>
                    <SheetDescription>
                        {form.timezone === TIMEZONE ? "Events show in every workspace." : `Times are in ${form.timezone.replaceAll("_", " ")} time.`}
                    </SheetDescription>
                </SheetHeader>
                <form className="mt-6 space-y-5" onSubmit={(e) => void save(e)}>
                    <Field label="Title" id="event-title">
                        <Input id="event-title" value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} required autoFocus={!saved} />
                    </Field>
                    <Field label="Calendar" id="event-calendar">
                        <select id="event-calendar" className={SELECT} value={form.calendar_id} onChange={(e) => set({ calendar_id: e.target.value })}>
                            {calendars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </Field>
                    <label htmlFor="event-all-day" className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                        <Checkbox id="event-all-day" checked={form.all_day} onCheckedChange={(c) => setAllDay(c === true)} />
                        All day
                    </label>
                    <Field label="Starts" id="event-start">
                        <Input id="event-start" type={type} min={min} max={max} value={form.start} onChange={(e) => setStart(e.target.value)} required />
                    </Field>
                    <Field label={form.all_day ? "Last day" : "Ends"} id="event-end">
                        <Input id="event-end" type={type} min={min} max={max} required
                               value={form.all_day && form.end ? addDays(form.end, -1) : form.end}
                               onChange={(e) => set({ end: form.all_day && e.target.value ? addDays(e.target.value, 1) : e.target.value })} />
                    </Field>
                    <RepeatFields start={form.start || form.end || "2026-01-01"} repeat={form.repeat} onChange={(repeat) => set({ repeat })} />
                    <fieldset className="space-y-2">
                        <legend className="text-sm font-medium">Reminders</legend>
                        <p className="text-sm text-muted-foreground">Reminders only appear while StudyBuddy is open. Choose up to {MAX_REMINDERS}.</p>
                        {(form.all_day ? DAY_REMINDERS : REMINDERS).map(([minutes, label]) => (
                            <label key={minutes} htmlFor={`event-reminder-${minutes}`} className="flex cursor-pointer items-center gap-2 text-sm">
                                <Checkbox id={`event-reminder-${minutes}`} checked={form.reminders.includes(minutes)}
                                          disabled={form.reminders.length >= MAX_REMINDERS && !form.reminders.includes(minutes)}
                                          onCheckedChange={(c) => setReminder(minutes, c === true)} />
                                {label}
                            </label>
                        ))}
                    </fieldset>
                    <Field label="Location" id="event-location">
                        <Input id="event-location" value={form.location} onChange={(e) => set({ location: e.target.value })} maxLength={200} />
                    </Field>
                    <PageLink event={saved} pageId={form.page_id} onChange={(page_id) => set({ page_id })} />
                    <Field label="Notes" id="event-notes">
                        <Textarea id="event-notes" value={form.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={4000} rows={4} />
                    </Field>
                    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
                    <div className="flex items-center gap-2">
                        <Button type="submit" disabled={busy}>
                            {busy ? <Spinner className="h-4 w-4" /> : null}
                            {saved ? "Save" : "Add event"}
                        </Button>
                        <Button type="button" variant="ghost" onClick={close} disabled={busy}>Cancel</Button>
                        {saved ? <Button type="button" variant="ghost" className="ml-auto text-destructive hover:text-destructive" onClick={() => void remove()} disabled={busy}>Delete</Button> : null}
                    </div>
                </form>
            </SheetContent>
        </Sheet>
    )
}
