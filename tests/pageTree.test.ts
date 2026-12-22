import assert from "node:assert/strict"
import { test } from "node:test"

import { childrenByParent, levelOf, possibleParents } from "../src/lib/pageTree.ts"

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
