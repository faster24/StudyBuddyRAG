import type { Homework } from "../types/type.ts"

const DAY = 86_400_000
// Older missing work stays on the Classroom page, so it doesn't fill the dashboard for ever
const RECENTLY_MISSED = 14 * DAY

// Links come from other people's posts, so only ordinary web addresses are opened
export const safeLink = (link: string | null): string | undefined => (link?.startsWith("https://") ? link : undefined)

/** For the dashboard: recently missed work first, then what's due next. */
export function dueSoon(homework: Homework[], now: number, limit = 5): Homework[] {
    const dated = homework.filter((h) => h.due_at)
    const missed = dated.filter((h) => h.status === "missing" && Date.parse(h.due_at!) > now - RECENTLY_MISSED)
    return [...missed, ...dated.filter((h) => h.status === "todo")].slice(0, limit)
}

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
export function dueLabel(dueAt: string, now: Date, locale?: string): string {
    const due = new Date(dueAt)
    const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    const days = Math.round((midnight(due) - midnight(now)) / DAY)
    const day = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days === -1 ? "Yesterday"
        : due.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short", ...(due.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) })
    return `${day}, ${due.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}`
}
