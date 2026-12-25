import { type FormEvent, type ReactNode, useState } from "react"
import { Plus, X } from "lucide-react"
import { toast } from "sonner"

import Attachments from "@/components/classroom/Attachments"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { safeLink } from "@/lib/classroom"
import { confirm, confirmDiscard } from "@/lib/dialogs"
import { getErrorMessage } from "@/lib/errors"
import { TIMEZONE } from "@/lib/events"
import { type BoardCard, cardDue, COLUMNS, notHandedIn } from "@/lib/tasks"
import TaskService from "@/services/taskService"
import type { BoardColumn, Task, TaskFields } from "@/types/type.ts"

const MAX_STEPS = 30
const REMIND: [TaskFields["remind_minutes"], string][] = [[0, "Off"], [60, "1 hour before"], [1440, "1 day before"], [2880, "2 days before"]]
const DAY_REMIND: [TaskFields["remind_minutes"], string][] = [[0, "Off"], [1440, "9:00 the day before"], [2880, "9:00 two days before"]]

const Field = ({ label, id, children }: { label: string; id: string; children: ReactNode }) => (
    <div className="space-y-2">
        <label htmlFor={id} className="block text-sm font-medium">{label}</label>
        {children}
    </div>
)

function ColumnField({ value, disabled, onChange }: { value: BoardColumn; disabled?: boolean; onChange: (column: BoardColumn) => void }) {
    return (
        <Field label="Column" id="task-column">
            <Select id="task-column" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as BoardColumn)}>
                {COLUMNS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </Select>
        </Field>
    )
}

const fieldsOf = (t: Task): TaskFields => ({
    title: t.title, notes: t.notes, checklist: t.checklist, due_day: t.due_day, due_time: t.due_time, remind_minutes: t.remind_minutes, column: t.column,
})

function TaskForm({ task, onClose, onSaved, onRemoved }: { task: Task; onClose: () => void; onSaved: (task: Task) => void; onRemoved: () => void }) {
    const [form, setForm] = useState(() => fieldsOf(task))
    const [step, setStep] = useState("")
    const [busy, setBusy] = useState(false)
    const set = (changes: Partial<TaskFields>) => setForm((f) => ({ ...f, ...changes }))
    const setStepAt = (at: number, changes: Partial<TaskFields["checklist"][number]>) =>
        set({ checklist: form.checklist.map((s, i) => (i === at ? { ...s, ...changes } : s)) })
    const addStep = () => {
        if (!step.trim() || form.checklist.length >= MAX_STEPS) return
        set({ checklist: [...form.checklist, { text: step.trim(), done: false }] })
        setStep("")
    }
    const remindAt = (minutes: TaskFields["remind_minutes"]) => {
        set({ remind_minutes: minutes })
        // Only asked here, where the student has just said they want one
        if (minutes && "Notification" in window && Notification.permission === "default") void Notification.requestPermission()
    }

    const close = async () => {
        if (!busy && ((!step.trim() && JSON.stringify(form) === JSON.stringify(fieldsOf(task))) || await confirmDiscard())) onClose()
    }
    const run = async (work: () => Promise<void>, fallback: string) => {
        try {
            setBusy(true)
            await work()
        } catch (err) {
            toast.error(getErrorMessage(err, fallback))
            setBusy(false)
        }
    }
    const save = (e: FormEvent) => {
        e.preventDefault()
        // A step that was typed but not added yet counts, and an emptied one is gone
        const checklist = [...form.checklist, { text: step, done: false }].map((s) => ({ ...s, text: s.text.trim() })).filter((s) => s.text).slice(0, MAX_STEPS)
        void run(async () => onSaved(await TaskService.update(task.id, { ...form, checklist, timezone: TIMEZONE })), "We couldn't save the task.")
    }
    const remove = async () => {
        if (await confirm({ title: "Delete this task?", description: `"${task.title}" will be deleted. This can't be undone.`, action: "Delete task", destructive: true })) void run(async () => {
            await TaskService.remove(task.id)
            onRemoved()
        }, "We couldn't delete the task.")
    }

    return (
        <Sheet open onOpenChange={(open) => { if (!open) void close() }}>
            <SheetContent className="w-full overflow-y-auto sm:max-w-md">
                <SheetHeader>
                    <SheetTitle>Task</SheetTitle>
                    <SheetDescription>Tasks show in every workspace.</SheetDescription>
                </SheetHeader>
                <form className="mt-6 space-y-5" onSubmit={save}>
                    <Field label="Title" id="task-title">
                        <Input id="task-title" value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} required />
                    </Field>
                    <ColumnField value={form.column} onChange={(column) => set({ column })} />
                    <div className="grid grid-cols-2 gap-3">
                        <Field label="Due date" id="task-day">
                            <Input id="task-day" type="date" min="2000-01-01" max="2099-12-31" value={form.due_day ?? ""}
                                   onChange={(e) => set(e.target.value ? { due_day: e.target.value } : { due_day: null, due_time: null })} />
                        </Field>
                        <Field label="Time (optional)" id="task-time">
                            <Input id="task-time" type="time" disabled={!form.due_day} value={form.due_time ?? ""}
                                   onChange={(e) => set({ due_time: e.target.value || null, ...(!e.target.value && form.remind_minutes === 60 ? { remind_minutes: 1440 } : {}) })} />
                        </Field>
                    </div>
                    {form.due_day ? (
                        <Field label="Remind me" id="task-remind">
                            <Select id="task-remind" value={form.remind_minutes} aria-describedby="task-remind-help" onChange={(e) => remindAt(Number(e.target.value) as TaskFields["remind_minutes"])}>
                                {(form.due_time ? REMIND : DAY_REMIND).map(([minutes, label]) => <option key={minutes} value={minutes}>{label}</option>)}
                            </Select>
                            <p id="task-remind-help" className="text-sm text-muted-foreground">Only while StudyBuddy is open.</p>
                        </Field>
                    ) : null}
                    <fieldset className="space-y-2">
                        <legend className="mb-2 text-sm font-medium">Checklist</legend>
                        {form.checklist.map((s, i) => (
                            <div key={i} className="flex items-center gap-2">
                                <Checkbox checked={s.done} aria-label={`Done: ${s.text}`} onCheckedChange={(c) => setStepAt(i, { done: c === true })} />
                                <Input value={s.text} maxLength={200} aria-label={`Step ${i + 1}`} onChange={(e) => setStepAt(i, { text: e.target.value })} />
                                <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0 text-muted-foreground" aria-label={`Remove step ${i + 1}`}
                                        onClick={() => set({ checklist: form.checklist.filter((_, x) => x !== i) })}><X aria-hidden="true" /></Button>
                            </div>
                        ))}
                        {form.checklist.length < MAX_STEPS ? (
                            <div className="flex items-center gap-2">
                                <Input value={step} maxLength={200} placeholder="Add a step" aria-label="Add a step" onChange={(e) => setStep(e.target.value)}
                                       onKeyDown={(e) => {
                                           // Enter adds the step, and must not save the form. While choosing a character in an input method it does neither
                                           if (e.key !== "Enter" || e.nativeEvent.isComposing) return
                                           e.preventDefault()
                                           addStep()
                                       }} />
                                <Button type="button" variant="outline" size="icon" className="size-10 shrink-0" aria-label="Add step" onClick={addStep}><Plus aria-hidden="true" /></Button>
                            </div>
                        ) : <p className="text-sm text-muted-foreground">That's the most steps a task can have.</p>}
                    </fieldset>
                    <Field label="Notes" id="task-notes">
                        <Textarea id="task-notes" value={form.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={4000} rows={4} />
                    </Field>
                    <div className="flex items-center gap-2">
                        <Button type="submit" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : null} Save</Button>
                        <Button type="button" variant="ghost" onClick={() => void close()} disabled={busy}>Cancel</Button>
                        <Button type="button" variant="ghost" className="ml-auto text-destructive hover:text-destructive" onClick={() => void remove()} disabled={busy}>Delete</Button>
                    </div>
                </form>
            </SheetContent>
        </Sheet>
    )
}

type Props = {
    card: BoardCard
    onClose: () => void
    onMove: (column: BoardColumn) => void
    onSaved: (task: Task) => void
    onRemoved: () => void
}

/** The side panel of one card: a task to edit, or homework to read. */
export default function TaskSheet({ card, onClose, onMove, onSaved, onRemoved }: Props) {
    if (card.task) return <TaskForm task={card.task} onClose={onClose} onSaved={onSaved} onRemoved={onRemoved} />
    const h = card.homework
    const link = safeLink(h.link)
    const due = cardDue(card, new Date())
    return (
        <Sheet open onOpenChange={(open) => { if (!open) onClose() }}>
            <SheetContent className="w-full space-y-6 overflow-y-auto sm:max-w-md">
                <SheetHeader className="pr-10 text-left">
                    <SheetTitle className="break-words">{h.title}</SheetTitle>
                    <SheetDescription>{[h.course, due ? `Due ${due}` : "No due date"].filter(Boolean).join(" · ")}</SheetDescription>
                </SheetHeader>
                <div className="space-y-2">
                    <ColumnField value={h.column} disabled={h.status === "done"} onChange={onMove} />
                    {h.status === "done" ? <p className="text-sm text-muted-foreground">Handed in on Classroom, so it stays in Done.</p> : null}
                    {notHandedIn(card) ? <p className="text-sm text-muted-foreground">Not handed in on Classroom. StudyBuddy can't hand it in for you.</p> : null}
                </div>
                {h.text ? <p className="whitespace-pre-wrap break-words text-sm">{h.text}</p> : null}
                <Attachments files={h.files} />
                {link ? <Button asChild><a href={link} target="_blank" rel="noopener noreferrer">Open in Classroom</a></Button> : null}
            </SheetContent>
        </Sheet>
    )
}
