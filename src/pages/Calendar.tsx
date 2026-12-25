import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import type { DateSelectArg, DatesSetArg, EventClickArg, EventInput } from "@fullcalendar/core"
import dayGridPlugin from "@fullcalendar/daygrid"
import interactionPlugin, { type EventResizeDoneArg } from "@fullcalendar/interaction"
import listPlugin from "@fullcalendar/list"
import FullCalendar from "@fullcalendar/react"
import timeGridPlugin from "@fullcalendar/timegrid"
import { Plus } from "lucide-react"
import { toast } from "sonner"

import CalendarList, { ShowToggle } from "@/components/calendar/CalendarList"
import { SCOPE_LABELS, useChoice } from "@/components/calendar/ChoiceSheet"
import EventSheet from "@/components/calendar/EventSheet"
import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { addDays, localDay, localTime, saveChoices, shift } from "@/lib/calendar"
import { safeLink } from "@/lib/classroom"
import { getErrorMessage } from "@/lib/errors"
import { CLASSROOM_UPDATED_EVENT, TIMEZONE } from "@/lib/events"
import CalendarService from "@/services/calendarService"
import type { CalendarEvent, CalendarEventFields, CalendarLayers, ChangeScope, StudentCalendar } from "@/types/type.ts"

import "@/components/calendar/calendar.css"

const VIEWS = { month: "dayGridMonth", week: "timeGridWeek", day: "timeGridDay", agenda: "listMonth" }
const LAYERS = { exams: "Exams", homework: "Homework", tasks: "Tasks", due: "Due reviews", past: "Past study" }
const HIDDEN_KEY = "calendar_hidden"
const HOUR = 3_600_000
const CLOCK = { hour: "numeric", minute: "2-digit" } as const

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function layerEvents(layers: CalendarLayers, isShown: (key: string) => boolean): EventInput[] {
    const item = (key: string, day: string, title: string, link: string | null): EventInput => ({
        id: `layer:${key}:${day}`, title, start: day, allDay: true, editable: false, interactive: link !== null,
        classNames: ["cal-layer", ...(link ? [] : ["cal-plain"])], extendedProps: { link, rank: key.startsWith("exam") ? 0 : key.startsWith("homework") || key.startsWith("task") ? 1 : 2 },
    })
    return [
        ...(isShown("exams") ? layers.exams.map((e, i) => item(`exam${i}`, e.day, `Exam: ${e.name}`, "/plans")) : []),
        // Google gives a moment; the day depends on where the student is
        ...(isShown("homework") ? layers.homework.map((h) => item(`homework${h.id}`, localDay(new Date(h.due_at!)),
            `${h.status === "done" ? "Handed in" : h.column === "done" ? "Done" : h.status === "missing" ? "Missing" : "Due"}: ${h.title}`, safeLink(h.link) ?? "/classroom")) : []),
        ...(isShown("tasks") ? layers.tasks.map((t) => item(`task${t.id}`, t.day, `${t.column === "done" ? "Done" : "Task"}: ${t.title}`, `/tasks?card=${encodeURIComponent(t.id)}`)) : []),
        ...(isShown("due") ? layers.due.map((d) => item("due", d.day, `${count(d.count, "card", "cards")} due`, "/review")) : []),
        ...(isShown("past") ? [
            ...layers.quizzes.map((q, i) => item(`quiz${i}`, q.day, `Quiz: ${q.title}, ${Math.round(q.percentage)}%`, `/my-quizzes/${encodeURIComponent(q.quiz_id)}`)),
            ...layers.reviewed.map((r) => item("reviewed", r.day, `Reviewed ${count(r.count, "card", "cards")}`, null)),
        ] : []),
    ]
}

const readHidden = (): string[] => {
    try {
        return JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "[]") as string[]
    } catch {
        return []
    }
}

export default function Calendar() {
    const navigate = useNavigate()
    const [params, setParams] = useSearchParams()
    // Only the first render's address matters; after that the calendar moves the address
    const [first] = useState(() => ({
        view: VIEWS[params.get("view") as keyof typeof VIEWS] ?? (window.innerWidth < 768 ? VIEWS.agenda : VIEWS.month),
        date: /^20\d\d-\d\d-\d\d$/.test(params.get("date") ?? "") ? params.get("date")! : localDay(new Date()),
    }))
    const [calendars, setCalendars] = useState<StudentCalendar[]>([])
    const [events, setEvents] = useState<CalendarEvent[]>([])
    const [layers, setLayers] = useState<CalendarLayers | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [hidden, setHidden] = useState(readHidden)
    const [open, setOpen] = useState<CalendarEvent | CalendarEventFields | null>(null)
    const { ask, sheet } = useChoice()
    const latest = useRef(0)
    const range = useRef({ from: "", to: "" }) // the days on screen

    const load = useCallback(async () => {
        const turn = ++latest.current
        const { from, to } = range.current
        try {
            const [c, e, l] = await Promise.all([
                CalendarService.calendars(), CalendarService.events(from, to), CalendarService.layers(from, to),
            ])
            if (turn !== latest.current) return // the student has moved on to other dates
            setCalendars(c)
            setEvents(e)
            setLayers(l)
            setError(null)
        } catch (err) {
            if (turn === latest.current) setError(getErrorMessage(err, "We couldn't load your calendar."))
        }
    }, [])

    useEffect(() => {
        // Before the calendar has drawn there are no dates to load; it loads by itself then
        const refresh = () => { if (range.current.from) void load() }
        window.addEventListener(CLASSROOM_UPDATED_EVENT, refresh)
        return () => window.removeEventListener(CLASSROOM_UPDATED_EVENT, refresh)
    }, [load])

    const isShown = useCallback((key: string) => !hidden.includes(key), [hidden])
    const show = (key: string, shown: boolean) => {
        const next = shown ? hidden.filter((k) => k !== key) : [...hidden, key]
        localStorage.setItem(HIDDEN_KEY, JSON.stringify(next))
        setHidden(next)
    }

    const items = useMemo<EventInput[]>(() => {
        const byId = new Map(calendars.map((c) => [c.id, c]))
        return [
            ...events.filter((e) => isShown(e.calendar_id)).map((e) => ({
                id: `${e.id}:${e.day}`, title: e.title, start: e.starts_at, end: e.ends_at, allDay: e.all_day,
                classNames: [`cal-${byId.get(e.calendar_id)?.color ?? "slate"}`],
                extendedProps: { rank: 1, event: e, calendar: byId.get(e.calendar_id)?.name },
            })),
            ...(layers ? layerEvents(layers, isShown) : []),
        ]
    }, [events, calendars, layers, isShown])

    const onDates = ({ start, end, view }: DatesSetArg) => {
        range.current = { from: localDay(start), to: addDays(localDay(end), -1) }
        void load()
        const name = Object.entries(VIEWS).find(([, v]) => v === view.type)?.[0] ?? "month"
        setParams({ view: name, date: localDay(view.calendar.getDate()) }, { replace: true })
    }

    const draft = (start: string, end: string, all_day: boolean): CalendarEventFields => ({
        calendar_id: (calendars.find((c) => isShown(c.id)) ?? calendars[0]).id, title: "", location: "", notes: "", page_id: null,
        all_day, start, end, timezone: TIMEZONE, repeat: null, reminders: [],
    })

    const addNow = () => {
        const start = `${localTime(new Date(Date.now() + HOUR)).slice(0, 13)}:00`
        setOpen(draft(start, shift(start, HOUR), false))
    }

    const onSelect = ({ start, end, allDay, view }: DateSelectArg) => {
        view.calendar.unselect()
        if (!calendars.length) return
        const [from, to] = [localDay(start), localDay(end)]
        // One day in the month view is usually for something with a time
        if (view.type === VIEWS.month && addDays(from, 1) === to) setOpen(draft(`${from}T09:00`, `${from}T10:00`, false))
        else setOpen(allDay ? draft(from, to, true) : draft(localTime(start), localTime(end), false))
    }

    const onClick = ({ event }: EventClickArg) => {
        if (event.extendedProps.event) setOpen(event.extendedProps.event as CalendarEvent)
        else if (event.extendedProps.link) {
            const link = event.extendedProps.link as string
            if (link.startsWith("/")) void navigate(link)
            else window.open(link, "_blank", "noopener")
        }
    }

    // Dragged or resized: save it, or put it back
    const onMoved = async ({ event: moved, revert }: Pick<EventResizeDoneArg, "event" | "revert">) => {
        const old = moved.extendedProps.event as CalendarEvent
        const at = (d: Date) => (moved.allDay ? localDay(d) : localTime(d, old.timezone))
        const start = at(moved.start!)
        // There's no end after a move between the all-day row and the hours
        const end = moved.end ? at(moved.end) : moved.allDay ? addDays(start, 1) : shift(start, HOUR)
        const { calendar_id, title, location, notes, page_id, timezone, reminders } = old
        const { scopes, repeat } = saveChoices(old, { start, repeat: old.repeat })
        const scope = old.repeat ? await ask({
            title: `Move ${old.title}`,
            description: scopes.length === 1 ? "It repeats on several days, so only this one can move to another day." : "This event repeats. Which ones do you want to change?",
            choices: scopes.map((s) => ({ value: s, label: SCOPE_LABELS[s] })),
        }) as ChangeScope | null : "all"
        if (!scope) return revert()
        try {
            await CalendarService.update(old, scope, { calendar_id, title, location, notes, page_id, timezone, reminders, repeat, all_day: moved.allDay, start, end })
        } catch (err) {
            revert()
            toast.error(getErrorMessage(err, "Couldn't move the event. It's back where it was."))
        }
        await load()
    }

    return (
        <main className="w-full space-y-6">
            <PageHeader title="Calendar" description="Your events, tasks and homework, with this workspace's exams, reviews and past study."
                        actions={<Button type="button" onClick={addNow} disabled={!calendars.length}><Plus /> New event</Button>} />

            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Calendar unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{error}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            ) : null}

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_14rem]">
                <div className="study-calendar min-w-0 rounded-xl border bg-card p-3 md:p-4">
                    <FullCalendar
                        plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
                        initialView={first.view}
                        initialDate={first.date}
                        headerToolbar={{ left: "prev,next today", center: "title", right: Object.values(VIEWS).join(",") }}
                        buttonText={{ today: "Today", month: "Month", week: "Week", day: "Day", list: "Agenda" }}
                        locale={navigator.language}
                        firstDay={1} // "every 2 weeks" counts whole weeks from Monday
                        height="max(75vh, 32rem)" // fixed, so the hours can open at 7:00
                        eventTimeFormat={CLOCK}
                        slotLabelFormat={CLOCK}
                        allDayText="All day"
                        dayMaxEvents
                        eventOrder="rank,start,-duration,allDay,title" // a full day folds its last items away, never an exam
                        scrollTime="07:00:00"
                        nowIndicator
                        navLinks
                        noEventsContent="Nothing in this month."
                        events={items}
                        datesSet={onDates}
                        selectable
                        select={onSelect}
                        editable
                        eventInteractive
                        eventClick={onClick}
                        eventDrop={(arg) => void onMoved(arg)}
                        eventResize={(arg) => void onMoved(arg)}
                        eventContent={({ event, timeText, view }) => (
                            <span className="cal-title" title={event.title}>
                                {timeText && !view.type.startsWith("list") ? <span className="text-muted-foreground">{timeText} </span> : null}
                                {event.title}
                                {event.extendedProps.calendar ? <span className="sr-only">, {event.extendedProps.calendar as string}</span> : null}
                            </span>
                        )}
                    />
                </div>
                <aside className="space-y-6" aria-label="What to show">
                    <CalendarList calendars={calendars} isShown={isShown} onShow={show} onChange={() => void load()} ask={ask} />
                    <section className="space-y-1" aria-labelledby="study-layers">
                        <h2 id="study-layers" className="text-sm font-semibold">Also show</h2>
                        {Object.entries(LAYERS).map(([key, label]) => (
                            <ShowToggle key={key} id={`show-${key}`} label={label} className="border border-dashed border-muted-foreground" shown={isShown(key)} onChange={(s) => show(key, s)} />
                        ))}
                    </section>
                </aside>
            </div>

            {open ? (
                <EventSheet event={open} calendars={calendars} ask={ask} onClose={() => setOpen(null)}
                            onSaved={() => { setOpen(null); void load() }} />
            ) : null}
            {sheet}
        </main>
    )
}
