import assert from "node:assert/strict"
import { test } from "node:test"

import { boardCards, cardDue, dueSoon, isOverdue, moved, notHandedIn } from "../src/lib/tasks.ts"
import type { Homework, Task } from "../src/types/type.ts"

process.env.TZ = "Asia/Bangkok"
const NOW = new Date("2026-12-28T10:00:00+07:00")

const task = (id: string, x: Partial<Task> = {}): Task =>
    ({ id, title: id, notes: "", checklist: [], due_day: null, due_time: null, due_at: null, remind_minutes: 1440, column: "todo", created_at: "2026-12-01T00:00:00+00:00", ...x })
const work = (id: string, x: Partial<Homework> = {}): Homework =>
    ({ id, title: id, text: "", course: "Physics", link: null, files: [], late: false, due_at: null, posted_at: "2026-12-02T00:00:00+00:00", status: "todo", column: "todo", ...x })

const board = {
    tasks: [task("old idea"), task("new idea", { created_at: "2026-12-20T00:00:00+00:00" }), task("today", { due_day: "2026-12-28", due_at: "2026-12-28T16:59:00+00:00" }),
        task("finished", { due_day: "2026-12-26", due_at: "2026-12-26T16:59:00+00:00", column: "done" })],
    homework: [work("lab", { due_at: "2026-12-27T10:00:00+00:00", status: "missing" }), work("reading")],
}
const ids = (cards: { id: string }[]) => cards.map((c) => c.id)
const find = (id: string, b = board) => boardCards(b).find((c) => c.id === id)!

test("cards go by due date, then newest first", () => {
    assert.deepEqual(ids(boardCards(board)), ["finished", "lab", "today", "new idea", "reading", "old idea"])
})

test("due soon leaves out finished and undated cards", () => {
    assert.deepEqual(ids(dueSoon(board)), ["lab", "today"])
    assert.deepEqual(ids(dueSoon(board, 1)), ["lab"])
})

test("overdue means past due and not done", () => {
    assert.deepEqual(boardCards(board).filter((c) => isOverdue(c, NOW.getTime())).map((c) => c.id), ["lab"])
})

test("moving changes one card and leaves the old board alone", () => {
    const next = moved(board, "lab", "done")
    assert.equal(find("lab", next).column, "done")
    assert.equal(find("lab").column, "todo")
    assert.equal(notHandedIn(find("lab", next)), true)
    assert.equal(notHandedIn(find("finished")), false)
})

test("a task without a time shows only its day", () => {
    assert.equal(cardDue(find("today"), NOW, "en-GB"), "Today")
    assert.equal(cardDue(find("lab"), NOW, "en-GB"), "Yesterday, 17:00")
    assert.equal(cardDue(find("reading"), NOW, "en-GB"), null)
})
