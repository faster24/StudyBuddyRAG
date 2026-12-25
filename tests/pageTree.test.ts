import assert from "node:assert/strict"
import { test } from "node:test"

import { childrenByParent, insideOf, levelOf, pathTo, possibleParents } from "../src/lib/pageTree.ts"

const page = (id: string, parent_id: string | null = null) => ({ id, parent_id, title: id })
// a > b > c > d > e, plus x > y
const pages = [page("a"), page("b", "a"), page("c", "b"), page("d", "c"), page("e", "d"), page("x"), page("y", "x")]
const parentsFor = (id: string) => possibleParents(pages, id).map((p) => p.page.id)

test("a page can't move under itself, its subpages, or too deep", () => {
    assert.deepEqual(parentsFor("y"), ["a", "b", "c", "d", "x"])
    assert.deepEqual(parentsFor("x"), ["a", "b", "c"]) // brings one level with it
    assert.deepEqual(parentsFor("b"), ["a", "x"]) // four levels tall
    assert.deepEqual(parentsFor("a"), [])
})

test("levels count from the top, and orphans show at the top", () => {
    assert.equal(levelOf(pages, "a"), 1)
    assert.equal(levelOf(pages, "e"), 5)
    assert.deepEqual(childrenByParent([page("z", "gone")]).get("")?.map((p) => p.id), ["z"])
})

test("the path to a page is every page above it, and stops at a missing parent or a loop", () => {
    assert.deepEqual(pathTo(pages, "d"), ["c", "b", "a"])
    assert.deepEqual(pathTo(pages, "a"), [])
    assert.deepEqual(pathTo(pages, "unknown"), [])
    assert.deepEqual(pathTo([page("z", "gone")], "z"), [])
    assert.deepEqual(pathTo([page("p", "q"), page("q", "p")], "p"), ["q", "p"])
})

test("a parent counts every page inside and takes the newest edit", () => {
    const edited = (id: string, parent: string | null, day: string) => ({ ...page(id, parent), updated_at: `2026-12-${day}T00:00:00Z` })
    const inside = insideOf(childrenByParent([edited("a", null, "01"), edited("b", "a", "02"), edited("c", "b", "09"), edited("x", "gone", "05")]))
    assert.deepEqual(inside.get("a"), { count: 2, edited: "2026-12-09T00:00:00Z" })
    assert.deepEqual(inside.get("c"), { count: 0, edited: "2026-12-09T00:00:00Z" })
    assert.deepEqual(inside.get("x"), { count: 0, edited: "2026-12-05T00:00:00Z" })
})
