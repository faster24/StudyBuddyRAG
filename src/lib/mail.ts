import { addDays, shift } from "./calendar.ts"
import type { CalendarEventFields, MailAction, MailFinding } from "../types/type.ts"

const HOUR = 3_600_000

// Starting values for the event form. Without a time it's an all-day event; without an end it lasts an hour
export function eventFrom(f: MailFinding, calendarId: string, timezone: string): CalendarEventFields {
    const start = f.start ? `${f.day}T${f.start}` : f.day
    const end = !f.start ? addDays(f.day, 1) : f.end ? `${f.day}T${f.end}` : shift(start, HOUR)
    return {
        calendar_id: calendarId, title: f.title, location: f.location, notes: `From: ${f.sender}\nMail: ${f.subject}\n\n"${f.quote}"`,
        page_id: null, all_day: !f.start, start, end, timezone, repeat: null, reminders: [1440],
    }
}

// What a finished action says in the list. Null while a reply still waits for the student
export function describeAction(a: MailAction): string | null {
    const mails = `${a.count ?? 0} ${a.count === 1 ? "mail" : "mails"}`
    const to = a.to ?? ""
    switch (a.status) {
        case "pending": return null
        case "sent": return `Sent to ${to}`
        case "drafted": return `Saved to Gmail drafts, for ${to}`
        case "discarded": return `Reply to ${to} discarded`
        // "sending" stays only if the server stopped part-way, so it's just as unclear
        case "sending":
        case "unknown": return `We can't tell if the mail to ${to} was sent. Check your Sent folder in Gmail before writing again.`
    }
    const done = {
        archive: `Archived ${mails}`, mark_read: `Marked ${mails} as read`, mark_unread: `Marked ${mails} as unread`,
        label: `Added the label "${a.label}" to ${mails}`, reply: "", new_mail: "",
    }[a.kind]
    return a.status === "undone" ? `${done} (undone)` : done
}
