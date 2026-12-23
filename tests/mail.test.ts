import assert from "node:assert/strict"
import { test } from "node:test"

import { describeAction, eventFrom } from "../src/lib/mail.ts"
import type { MailAction, MailFinding } from "../src/types/type.ts"

const finding: MailFinding = {
    id: "f", title: "Midterm", kind: "exam", change: true, day: "2027-01-31", start: "23:30", end: null, location: "Room 4", quote: "moved to",
    sender: "Dr. Lin", subject: "Midterm", in_calendar: false, in_knowledge_base: false,
}
const action: MailAction = { id: "a", kind: "archive", status: "done", count: 1, label: null, to: null, subject: null, body: null, created_at: "" }

test("a finding fills in the event form", () => {
    const event = eventFrom(finding, "cal", "Asia/Yangon")
    assert.equal(event.start, "2027-01-31T23:30")
    assert.equal(event.end, "2027-02-01T00:30")
    assert.deepEqual([event.all_day, event.reminders, event.location], [false, [1440], "Room 4"])
    assert.equal(eventFrom({ ...finding, start: "09:00", end: "11:00" }, "cal", "UTC").end, "2027-01-31T11:00")
})

test("without a time it's an all-day event that ends the next day", () => {
    const event = eventFrom({ ...finding, start: null }, "cal", "UTC")
    assert.deepEqual([event.all_day, event.start, event.end], [true, "2027-01-31", "2027-02-01"])
})

test("actions say what happened, and an unclear send never looks sent", () => {
    assert.equal(describeAction(action), "Archived 1 mail")
    assert.equal(describeAction({ ...action, kind: "label", label: "School", count: 3, status: "undone" }), 'Added the label "School" to 3 mails (undone)')
    assert.equal(describeAction({ ...action, kind: "reply", status: "pending" }), null)
    for (const status of ["unknown", "sending"] as const) {
        assert.match(describeAction({ ...action, kind: "reply", status, to: "lin@uni.edu" })!, /Check your Sent folder/)
    }
})
