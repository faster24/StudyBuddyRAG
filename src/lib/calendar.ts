import type { CalendarEventFields, CalendarRepeat, ChangeScope } from "@/types/type.ts"

const DAY = 86_400_000

// A day or local time read as if it were UTC, so adding days or hours never meets a clock change
const asUtc = (text: string) => Date.parse(text.length === 10 ? text : `${text}Z`)

export const shift = (text: string, ms: number): string => new Date(asUtc(text) + ms).toISOString().slice(0, text.length)

export const addDays = (text: string, days: number) => shift(text, days * DAY)

export const between = (from: string, to: string) => asUtc(to) - asUtc(from)

// 0 is Monday, as the backend counts
export const weekdayOf = (text: string) => (new Date(asUtc(text)).getUTCDay() + 6) % 7

// The clock time a moment has in a time zone: "2026-12-21T09:00"
export const localTime = (moment: Date, timeZone?: string): string =>
    moment.toLocaleString("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(" ", "T")

export const localDay = (moment: Date): string => localTime(moment).slice(0, 10)

// Weekly on just the old weekday means "same day as the event", so it follows the event to its new day
export function followStart(repeat: CalendarRepeat | null, oldStart: string, newStart: string): CalendarRepeat | null {
    const follows = repeat?.freq === "weekly" && repeat.weekdays.length === 1 && repeat.weekdays[0] === weekdayOf(oldStart)
    return follows ? { ...repeat, weekdays: [weekdayOf(newStart)] } : repeat
}

const sameRepeat = (a: CalendarRepeat | null, b: CalendarRepeat | null) =>
    a === b || (!!a && !!b && a.freq === b.freq && a.interval === b.interval && a.until === b.until && a.count === b.count
        && a.weekdays.join() === b.weekdays.join())

// What a save can apply to, and the repeat to send. The server moves an unchanged repeat along with the event.
export function saveChoices(old: Pick<CalendarEventFields, "start" | "repeat">, next: Pick<CalendarEventFields, "start" | "repeat">):
    { scopes: ChangeScope[]; repeat: CalendarRepeat | null } {
    if (!old.repeat) return { scopes: ["all"], repeat: next.repeat }
    if (!sameRepeat(followStart(old.repeat, old.start, next.start), next.repeat)) return { scopes: ["following", "all"], repeat: next.repeat }
    const otherDay = weekdayOf(old.start) !== weekdayOf(next.start)
    const severalDays = old.repeat.freq === "weekly" && old.repeat.weekdays.length > 1
    return { scopes: otherDay && severalDays ? ["this"] : ["this", "following", "all"], repeat: old.repeat }
}

// Reminders whose time has come. `late` ones came while StudyBuddy was closed or the computer was asleep.
export function dueReminders<T extends { at: string }>(reminders: T[], now: number): { onTime: T[]; late: T[]; later: T[] } {
    const out = { onTime: [] as T[], late: [] as T[], later: [] as T[] }
    for (const r of reminders) {
        const wait = Date.parse(r.at) - now
        out[wait > 0 ? "later" : wait > -2 * 60_000 ? "onTime" : "late"].push(r)
    }
    return out
}
