import type { Homework } from "../types/type.ts"

const DAY = 86_400_000

// Links come from other people's posts, so only ordinary web addresses are opened
export const safeLink = (link: string | null): string | undefined => (link?.startsWith("https://") ? link : undefined)

export function groupHomework(homework: Homework[]) {
    return {
        todo: homework.filter((h) => h.status === "todo" && h.due_at),
        // The latest first in both: a term of old work can be long
        missing: homework.filter((h) => h.status === "missing").reverse(),
        undated: homework.filter((h) => h.status === "todo" && !h.due_at),
        done: homework.filter((h) => h.status === "done").reverse(),
    }
}

/** "Today, 23:59", "Tomorrow, 09:00" or "Mon, 4 Jan, 23:59", in the student's own time zone. */
export function dueLabel(dueAt: string, now: Date, locale?: string, timed = true): string {
    const due = new Date(dueAt)
    const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    const days = Math.round((midnight(due) - midnight(now)) / DAY)
    const day = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days === -1 ? "Yesterday"
        : due.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short", ...(due.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) })
    return !timed ? day : `${day}, ${due.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}`
}
