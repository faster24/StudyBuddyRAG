import assert from "node:assert/strict"
import { test } from "node:test"

import { dueLabel, dueSoon, groupHomework, safeLink } from "../src/lib/classroom.ts"
import type { Homework } from "../src/types/type.ts"

process.env.TZ = "Asia/Bangkok"
const NOW = new Date("2026-12-28T10:00:00+07:00")

const work = (title: string, status: Homework["status"], due_at: string | null): Homework =>
    ({ id: title, title, status, due_at, text: "", course: "Physics", link: null, files: [], late: false })

// Soonest due first, as the server sends it
const all = [
    work("ancient", "missing", "2026-10-01T10:00:00+00:00"), work("handed in", "done", "2026-12-20T10:00:00+00:00"),
    work("missed", "missing", "2026-12-27T10:00:00+00:00"), work("next", "todo", "2026-12-29T10:00:00+00:00"),
    work("later", "todo", "2027-01-05T10:00:00+00:00"), work("any time", "todo", null),
]
const titles = (items: Homework[]) => items.map((h) => h.title)

test("the dashboard shows recent misses, then what's next, and never old or handed-in work", () => {
    assert.deepEqual(titles(dueSoon(all, NOW.getTime())), ["missed", "next", "later"])
    assert.deepEqual(titles(dueSoon(all, NOW.getTime(), 2)), ["missed", "next"])
})

test("every piece of homework is in exactly one group", () => {
    const groups = groupHomework(all)
    assert.deepEqual([titles(groups.todo), titles(groups.missing), titles(groups.undated), titles(groups.done)],
        [["next", "later"], ["missed", "ancient"], ["any time"], ["handed in"]])
    assert.equal(Object.values(groups).flat().length, all.length)
})

test("due days follow the student's time zone, not Google's UTC", () => {
    assert.match(dueLabel("2026-12-28T16:59:00+00:00", NOW, "en-GB"), /^Today, 23:59$/)
    assert.match(dueLabel("2026-12-28T17:00:00+00:00", NOW, "en-GB"), /^Tomorrow, 00:00$/)
    assert.match(dueLabel("2026-12-27T10:00:00+00:00", NOW, "en-GB"), /^Yesterday, 17:00$/)
    assert.match(dueLabel("2027-01-05T10:00:00+00:00", NOW, "en-GB"), /2027/)
})

test("only web links open", () => {
    assert.equal(safeLink("https://classroom.google.com/x"), "https://classroom.google.com/x")
    assert.equal(safeLink("javascript:alert(1)"), undefined)
    assert.equal(safeLink(null), undefined)
})
