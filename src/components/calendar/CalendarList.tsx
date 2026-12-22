import { type FormEvent, useState } from "react"
import { MoreHorizontal, Plus } from "lucide-react"
import { toast } from "sonner"

import type { Ask } from "@/components/calendar/ChoiceSheet"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { getErrorMessage } from "@/lib/errors"
import { cn } from "@/lib/utils"
import CalendarService from "@/services/calendarService"
import type { CalendarColor, StudentCalendar } from "@/types/type.ts"

const COLORS: CalendarColor[] = ["violet", "blue", "teal", "green", "amber", "orange", "rose", "slate"]
const MAX_CALENDARS = 10

function CalendarForm({ calendar, onDone }: { calendar: StudentCalendar | null; onDone: (saved: boolean) => void }) {
    const [name, setName] = useState(calendar?.name ?? "")
    const [color, setColor] = useState<CalendarColor>(calendar?.color ?? "teal")
    const [busy, setBusy] = useState(false)

    const save = async (event: FormEvent) => {
        event.preventDefault()
        try {
            setBusy(true)
            await CalendarService.saveCalendar(calendar?.id ?? null, { name: name.trim(), color })
            onDone(true)
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't save the calendar."))
            setBusy(false)
        }
    }

    return (
        <form className="space-y-3 rounded-lg border p-3" onSubmit={(e) => void save(e)}>
            <Input aria-label="Calendar name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required autoFocus />
            <fieldset className="flex flex-wrap gap-2">
                <legend className="sr-only">Colour</legend>
                {COLORS.map((c) => (
                    <label key={c} className={cn("cal-dot relative size-6 cursor-pointer rounded-full ring-offset-2 ring-offset-card has-checked:ring-2 has-checked:ring-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring", `cal-${c}`)}>
                        <input type="radio" name="calendar-color" className="sr-only" aria-label={c} checked={color === c} onChange={() => setColor(c)} />
                    </label>
                ))}
            </fieldset>
            <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={busy || !name.trim()}>Save</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => onDone(false)}>Cancel</Button>
            </div>
        </form>
    )
}

export function ShowToggle({ id, label, className, shown, onChange }: { id: string; label: string; className: string; shown: boolean; onChange: (shown: boolean) => void }) {
    return (
        <label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-1 text-sm">
            <Checkbox id={id} checked={shown} onCheckedChange={(c) => onChange(c === true)} />
            <span className={cn("size-2.5 shrink-0 rounded-full", className)} aria-hidden="true" />
            <span className="truncate">{label}</span>
        </label>
    )
}

type Props = {
    calendars: StudentCalendar[]
    isShown: (key: string) => boolean
    onShow: (key: string, shown: boolean) => void
    onChange: () => void
    ask: Ask
}

export default function CalendarList({ calendars, isShown, onShow, onChange, ask }: Props) {
    const [editing, setEditing] = useState<string | null>(null) // a calendar's id, or "new"

    const remove = async (calendar: StudentCalendar) => {
        const others = calendars.filter((c) => c.id !== calendar.id)
        const choice = await ask({
            title: `Delete ${calendar.name}?`,
            description: "Choose what happens to its events.",
            choices: [...others.map((c) => ({ value: c.id, label: `Move its events to ${c.name}` })),
                { value: "delete", label: "Delete its events too. This can't be undone.", destructive: true }],
        })
        if (!choice) return
        try {
            await CalendarService.removeCalendar(calendar.id, choice === "delete" ? { delete_events: true } : { move_to: choice })
            onChange()
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't delete the calendar."))
        }
    }

    const done = (saved: boolean) => {
        setEditing(null)
        if (saved) onChange()
    }

    return (
        <section className="space-y-1" aria-labelledby="my-calendars">
            <h2 id="my-calendars" className="text-sm font-semibold">My calendars</h2>
            <ul>
                {calendars.map((c) => (
                    <li key={c.id}>
                        {editing === c.id ? <CalendarForm calendar={c} onDone={done} /> : (
                            <div className="flex items-center">
                                <ShowToggle id={`show-${c.id}`} label={c.name} className={`cal-dot cal-${c.color}`} shown={isShown(c.id)} onChange={(s) => onShow(c.id, s)} />
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Options for ${c.name}`}>
                                            <MoreHorizontal />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    {/* Focus goes to the form or question that opens, not back to the button */}
                                    <DropdownMenuContent align="end" onCloseAutoFocus={(e) => e.preventDefault()}>
                                        <DropdownMenuItem onSelect={() => setEditing(c.id)}>Rename or recolour</DropdownMenuItem>
                                        <DropdownMenuItem disabled={calendars.length === 1} onSelect={() => void remove(c)}>Delete</DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        )}
                    </li>
                ))}
            </ul>
            {editing === "new" ? <CalendarForm calendar={null} onDone={done} /> : (
                <Button type="button" variant="ghost" size="sm" disabled={calendars.length >= MAX_CALENDARS} onClick={() => setEditing("new")}>
                    <Plus /> Add calendar
                </Button>
            )}
        </section>
    )
}
