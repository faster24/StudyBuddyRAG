import { type FormEvent, useCallback, useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Plus } from "lucide-react"
import { toast } from "sonner"

import PageHeader from "@/components/PageHeader"
import TaskCard from "@/components/tasks/TaskCard"
import TaskSheet from "@/components/tasks/TaskSheet"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getErrorMessage } from "@/lib/errors"
import { CLASSROOM_UPDATED_EVENT } from "@/lib/events"
import { type BoardCard, boardCards, COLUMNS, moved } from "@/lib/tasks"
import { cn } from "@/lib/utils"
import TaskService from "@/services/taskService"
import type { Board, BoardColumn } from "@/types/type.ts"

const EMPTY = { todo: "Nothing to do yet. Add your first task above.", doing: "Move a card here when you start it.", done: "Finished cards go here." }

function QuickAdd({ onAdd }: { onAdd: (title: string) => Promise<boolean> }) {
    const [title, setTitle] = useState("")
    const [busy, setBusy] = useState(false)
    const add = async (e: FormEvent) => {
        e.preventDefault()
        if (!title.trim() || busy) return
        setBusy(true)
        if (await onAdd(title.trim())) setTitle("")
        setBusy(false)
    }
    return (
        <form className="flex gap-2" onSubmit={(e) => void add(e)}>
            {/* Not disabled while saving, so the next task can be typed straight away */}
            <Input value={title} maxLength={200} readOnly={busy} placeholder="Add a task" aria-label="Add a task" onChange={(e) => setTitle(e.target.value)} />
            <Button type="submit" size="icon" className="size-10 shrink-0" disabled={busy || !title.trim()} aria-label="Add task"><Plus aria-hidden="true" /></Button>
        </form>
    )
}

export default function Tasks() {
    const [params, setParams] = useSearchParams()
    const [board, setBoard] = useState<Board | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [tab, setTab] = useState<BoardColumn>("todo")
    const [dragged, setDragged] = useState<BoardCard | null>(null)
    const [over, setOver] = useState<BoardColumn | null>(null)

    const load = useCallback(async () => {
        try {
            setBoard(await TaskService.board())
            setError(null)
        } catch (err) {
            setError(getErrorMessage(err, "We couldn't load your task board."))
        }
    }, [])
    useEffect(() => {
        const refresh = () => void load()
        refresh()
        window.addEventListener(CLASSROOM_UPDATED_EVENT, refresh)
        return () => window.removeEventListener(CLASSROOM_UPDATED_EVENT, refresh)
    }, [load])

    const cards = board ? boardCards(board) : []
    const open = cards.find((c) => c.id === params.get("card"))
    const close = () => setParams({}, { replace: true })

    const add = async (title: string) => {
        try {
            const task = await TaskService.create(title)
            setBoard((b) => b && { ...b, tasks: [...b.tasks, task] })
            return true
        } catch (err) {
            toast.error(getErrorMessage(err, "We couldn't add the task."))
            return false
        }
    }

    // Moves at once, and goes back if saving fails
    const move = async (card: BoardCard, column: BoardColumn) => {
        if (card.column === column) return
        if (card.homework?.status === "done") return void toast("This is handed in on Classroom, so it stays in Done.")
        setBoard((b) => b && moved(b, card.id, column))
        try {
            await (card.task ? TaskService.update(card.id, { column }) : TaskService.moveHomework(card.id, column))
        } catch (err) {
            setBoard((b) => b && moved(b, card.id, card.column))
            toast.error(getErrorMessage(err, `We couldn't move "${card.title}".`))
        }
    }

    const drop = (column: BoardColumn) => {
        if (dragged) void move(dragged, column)
        setDragged(null)
        setOver(null)
    }

    return (
        <main className="w-full space-y-6">
            <PageHeader title="Task board" description="Your own tasks, and homework from Google Classroom once it's connected." />
            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Task board unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{error}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            ) : null}
            {!board && !error ? <div className="grid gap-4 lg:grid-cols-3">{COLUMNS.map((c) => <Skeleton key={c.key} className="h-64 rounded-xl" />)}</div> : null}

            {board ? (
                // One column at a time on phones and tablets; side by side where there is room
                <Tabs value={tab} onValueChange={(value) => setTab(value as BoardColumn)}>
                    <TabsList className="mb-4 grid w-full grid-cols-3 lg:hidden">
                        {COLUMNS.map((c) => <TabsTrigger key={c.key} value={c.key}>{c.label} ({cards.filter((x) => x.column === c.key).length})</TabsTrigger>)}
                    </TabsList>
                    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[repeat(3,minmax(0,1fr))]">
                        {COLUMNS.map((c) => {
                            const here = cards.filter((x) => x.column === c.key)
                            return (
                                <TabsContent key={c.key} value={c.key} forceMount
                                             className={cn("mt-0 min-h-64 space-y-3 rounded-xl bg-muted p-3 data-[state=inactive]:hidden lg:data-[state=inactive]:block",
                                                 over === c.key && dragged?.column !== c.key && "ring-2 ring-ring")}
                                             onDragOver={(e) => { if (dragged) { e.preventDefault(); setOver(c.key) } }}
                                             onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null) }}
                                             onDrop={(e) => { e.preventDefault(); drop(c.key) }}>
                                    <h2 className="px-1 font-semibold">{c.label} <span className="font-normal text-muted-foreground">({here.length})</span></h2>
                                    {c.key === "todo" ? <QuickAdd onAdd={add} /> : null}
                                    {c.key === "done" ? <p className="px-1 text-sm text-muted-foreground">Finished tasks are deleted after 14 days.</p> : null}
                                    {here.length ? (
                                        <ul className="space-y-3">
                                            {here.map((card) => <TaskCard key={card.id} card={card} onMove={(column) => void move(card, column)} onDrag={(on) => { setDragged(on ? card : null); if (!on) setOver(null) }} />)}
                                        </ul>
                                    ) : <p className="px-1 py-4 text-sm text-muted-foreground">{EMPTY[c.key]}</p>}
                                </TabsContent>
                            )
                        })}
                    </div>
                </Tabs>
            ) : null}

            {open ? (
                <TaskSheet key={open.id} card={open} onClose={close} onMove={(column) => void move(open, column)}
                           onSaved={(task) => { setBoard((b) => b && { ...b, tasks: b.tasks.map((t) => (t.id === task.id ? task : t)) }); close() }}
                           onRemoved={() => { setBoard((b) => b && { ...b, tasks: b.tasks.filter((t) => t.id !== open.id) }); close() }} />
            ) : null}
        </main>
    )
}
