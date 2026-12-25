import { dueLabel } from "./classroom.ts"
import type { Board, BoardColumn, Homework, Task } from "../types/type.ts"

export const COLUMNS: { key: BoardColumn; label: string }[] = [{ key: "todo", label: "To do" }, { key: "doing", label: "Doing" }, { key: "done", label: "Done" }]

export type BoardCard = { id: string; title: string; column: BoardColumn; due_at: string | null; added_at: string } & ({ task: Task; homework?: never } | { homework: Homework; task?: never })

/** Tasks and homework in one list: soonest due first, then those without a date, newest first. */
export function boardCards({ tasks, homework }: Board): BoardCard[] {
    const cards: BoardCard[] = [
        ...tasks.map((t) => ({ id: t.id, title: t.title, column: t.column, due_at: t.due_at, added_at: t.created_at, task: t })),
        ...homework.map((h) => ({ id: h.id, title: h.title, column: h.column, due_at: h.due_at, added_at: h.posted_at ?? "", homework: h })),
    ]
    return cards.sort((a, b) => {
        if (a.due_at && b.due_at) return Date.parse(a.due_at) - Date.parse(b.due_at)
        if (a.due_at || b.due_at) return a.due_at ? -1 : 1
        return (Date.parse(b.added_at) || 0) - (Date.parse(a.added_at) || 0)
    })
}

export const isOverdue = (card: BoardCard, now: number) => card.column !== "done" && !!card.due_at && Date.parse(card.due_at) < now

// Done here, but Classroom still waits for it
export const notHandedIn = (card: BoardCard) => card.column === "done" && !!card.homework && card.homework.status !== "done"

export function cardDue(card: BoardCard, now: Date, locale?: string): string | null {
    if (!card.due_at) return null
    // A task without a time is due that whole day, wherever the student is now
    if (card.task && !card.task.due_time) return dueLabel(`${card.task.due_day}T12:00`, now, locale, false)
    return dueLabel(card.due_at, now, locale)
}

/** For the dashboard: unfinished cards with a due date, overdue ones first. */
export const dueSoon = (board: Board, limit = 5): BoardCard[] => boardCards(board).filter((c) => c.due_at && c.column !== "done").slice(0, limit)

/** The board with one card in another column. */
export const moved = (board: Board, id: string, column: BoardColumn): Board => ({
    tasks: board.tasks.map((t) => (t.id === id ? { ...t, column } : t)),
    homework: board.homework.map((h) => (h.id === id ? { ...h, column } : h)),
})
