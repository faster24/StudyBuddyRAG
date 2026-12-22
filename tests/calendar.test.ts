import assert from "node:assert/strict"
import { test } from "node:test"

import { addDays, between, dueReminders, followStart, localTime, saveChoices, shift, weekdayOf } from "../src/lib/calendar.ts"

const weekly = (...weekdays: number[]) => ({ freq: "weekly" as const, interval: 1, weekdays, until: null, count: null })

test("days and times move without clock changes", () => {
    assert.equal(addDays("2027-03-28", 1), "2027-03-29")
    assert.equal(shift("2027-03-28T00:30", 3_600_000), "2027-03-28T01:30")
    assert.equal(between("2026-12-21T09:00", "2026-12-21T10:30"), 90 * 60_000)
    assert.equal(weekdayOf("2026-12-21"), 0)
    assert.equal(weekdayOf("2026-12-27T23:59"), 6)
})

test("a moment is written in the event's own time zone", () => {
    const moment = new Date("2026-12-21T17:30:00Z")
    assert.equal(localTime(moment, "Asia/Yangon"), "2026-12-22T00:00")
    assert.equal(localTime(moment, "America/New_York"), "2026-12-21T12:30")
})

test("a weekly event on one day follows its date", () => {
    assert.deepEqual(followStart(weekly(0), "2026-12-21", "2026-12-22"), weekly(1))
    assert.deepEqual(followStart(weekly(0, 2), "2026-12-21", "2026-12-22"), weekly(0, 2))
    assert.equal(followStart(null, "2026-12-21", "2026-12-22"), null)
})

test("what a save can apply to", () => {
    const at = (day: string, repeat: ReturnType<typeof weekly> | null) => ({ start: `2026-12-${day}T09:00`, repeat })
    const all = ["this", "following", "all"]
    assert.deepEqual(saveChoices(at("21", null), at("22", weekly(1))).scopes, ["all"])
    assert.deepEqual(saveChoices(at("21", weekly(0)), at("21", weekly(0))).scopes, all)
    // moved to Tuesday: the server gets the old rule and moves it along
    assert.deepEqual(saveChoices(at("21", weekly(0)), at("22", weekly(1))), { scopes: all, repeat: weekly(0) })
    assert.deepEqual(saveChoices(at("21", weekly(0, 2)), at("22", weekly(0, 2))).scopes, ["this"])
    assert.deepEqual(saveChoices(at("21", weekly(0, 2)), at("28", weekly(0, 2))).scopes, all)
    // a new rule can't be for one occurrence
    assert.deepEqual(saveChoices(at("21", weekly(0, 2)), at("21", weekly(1))), { scopes: ["following", "all"], repeat: weekly(1) })
    assert.deepEqual(saveChoices(at("21", weekly(0)), at("21", null)), { scopes: ["following", "all"], repeat: null })
})

test("reminders are on time, late or still to come", () => {
    const now = Date.parse("2026-12-21T09:00:00Z")
    const r = (at: string) => ({ at: `2026-12-21T${at}Z` })
    assert.deepEqual(dueReminders([r("09:00:00"), r("08:58:30"), r("08:50:00"), r("09:00:01")], now),
        { onTime: [r("09:00:00"), r("08:58:30")], late: [r("08:50:00")], later: [r("09:00:01")] })
})
