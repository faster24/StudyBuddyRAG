import assert from "node:assert/strict"
import { test } from "node:test"
import { getSchema, type JSONContent } from "@tiptap/core"
import { UniqueID } from "@tiptap/extension-unique-id"
import { EditorState, TextSelection } from "@tiptap/pm/state"

import { aiTarget, applySuggestion, findBlocks } from "../src/components/notebook/aiTarget.ts"
import { blockMath, blockTypes, diagram, flashcardsBlock, inlineMath, quizBlock, readCardIds, sourceNote, textExtensions } from "../src/components/notebook/nodes.ts"
import { isDue } from "../src/components/notebook/study.ts"
import { blocksToMarkdown, canRewrite } from "../src/lib/blocksToMarkdown.ts"
import { markdownToBlocks } from "../src/lib/markdownToBlocks.ts"

const extensions = [...textExtensions, inlineMath, blockMath, sourceNote, quizBlock, flashcardsBlock, diagram, UniqueID.configure({ types: blockTypes })]
const schema = getSchema(extensions)

const t = (text: string, ...marks: (string | object)[]): JSONContent =>
    ({ type: "text", text, ...(marks.length && { marks: marks.map((m) => (typeof m === "string" ? { type: m } : m)) }) }) as JSONContent
const p = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", ...(content.length && { content }) })
const li = (...content: JSONContent[]): JSONContent => ({ type: "listItem", content })
const list = (type: string, ...content: JSONContent[]): JSONContent => ({ type, content })
const cell = (type: string, attrs: object, text: string): JSONContent => ({ type, attrs, content: [p(t(text))] })
const row = (...content: JSONContent[]): JSONContent => ({ type: "tableRow", content })
const withIds = (blocks: JSONContent[]) => blocks.map((b, i) => ({ ...b, attrs: { ...b.attrs, id: `b${i}` } }))
const page = (...blocks: JSONContent[]) => EditorState.create({ schema, doc: schema.nodeFromJSON({ type: "doc", content: withIds(blocks) }) })
const select = (state: EditorState, from: string, to = from) => {
    const at = (text: string) => {
        let found = -1
        state.doc.descendants((node, pos) => { if (node.isText && found < 0 && node.text!.includes(text)) found = pos + node.text!.indexOf(text) })
        return found
    }
    return state.apply(state.tr.setSelection(TextSelection.create(state.doc, at(from), at(to) + (from === to ? 0 : to.length))))
}

test("ordinary content survives the trip to Markdown and back", () => {
    const cases: Record<string, JSONContent[]> = {
        marks: [p(t("a "), t("b", "bold"), t(" "), t("i", "italic"), t(" "), t("s", "strike"), t(" "), t("c", "code"), t(" "), t("u", "underline"))],
        both: [p(t("x", "bold", "italic"), t(" y"))],
        link: [p(t("see "), t("here", { type: "link", attrs: { href: "https://a.example/x_y" } }))],
        symbols: [p(t("2 * 3 * 4, snake_case_name, [x], array[0], <b> & ~a~ `q` a | b # no"))],
        prices: [p(t("costs $5 and $10"))],
        math: [p(t("E "), { type: "inlineMath", attrs: { latex: "a_1*b*c" } }, t(" ok")), { type: "blockMath", attrs: { latex: "\\frac{a}{b}" } }],
        heading: [{ type: "heading", attrs: { level: 2 }, content: [t("Hi")] }, p(t("x"))],
        lists: [list("bulletList", li(p(t("a")), list("orderedList", li(p(t("b"))))), li(p(t("c")), p(t("d"))))],
        numbered: [{ type: "orderedList", attrs: { start: 3 }, content: [li(p(t("a")))] }],
        tasks: [list("taskList", { type: "taskItem", attrs: { checked: true }, content: [p(t("a"))] })],
        quote: [list("blockquote", p(t("a")), p(t("b")))],
        code: [{ type: "codeBlock", attrs: { language: "py" }, content: [t("x = 1\n\ny # $5")] }],
        table: [list("table", row(cell("tableHeader", {}, "h"), cell("tableHeader", {}, "k")), row(cell("tableCell", {}, "1"), cell("tableCell", {}, "2 | 3")))],
        rule: [p(t("a")), { type: "horizontalRule" }, p(), p(t("b"))],
        lineBreak: [p(t("a"), { type: "hardBreak" }, t("b"))],
        spaces: [p(t("bold ", "bold"), t("x  y "))],
        diagram: [p(t("a")), { type: "diagram", attrs: { code: 'flowchart TD\n  A["x $5"] --> B[y]\n\n  B --> C' } }, p(t("b"))],
        diagramInList: [list("bulletList", li(p(t("a")), { type: "diagram", attrs: { code: "mindmap\n  root\n    b" } }))],
        burmese: [p(t("မြန်မာ "), t("စာ", "bold"), t("သား"))],
    }
    for (const [name, blocks] of Object.entries(cases)) assert.ok(canRewrite(blocks, extensions), name)
})

test("content Markdown would damage can't be rewritten", () => {
    const cases: Record<string, JSONContent[]> = {
        source: [p(t("a")), { type: "sourceNote", attrs: { sources: [{ label: "A.pdf" }] } }],
        merged: [list("table", row(cell("tableHeader", { colspan: 2 }, "h")), row(cell("tableCell", {}, "1"), cell("tableCell", {}, "2")))],
        quiz: [p(t("a")), { type: "quizBlock", attrs: { quizId: "quiz_1" } }],
        cards: [{ type: "flashcardsBlock", attrs: { cardIds: ["card_1"] } }],
        likeHeading: [p(t("# not a heading"))],
        likeList: [p(t("1. not a list"))],
        likeMath: [p(t("from $5 to $6$ odd"))],
        likeLink: [p(t("[x](https://a.example)"))],
    }
    for (const [name, blocks] of Object.entries(cases)) assert.equal(canRewrite(blocks, extensions), false, name)
})

test("the target is whole blocks, with the selected part and the text around them", () => {
    const state = page(p(t("before")), p(t("one two three")), p(t("four")), p(t("after")), p())
    const cursor = aiTarget(select(state, "two"), extensions)!
    assert.deepEqual([cursor.blockIds, cursor.selected, cursor.focus], [["b1"], "one two three", ""])
    assert.match(cursor.nearby, /^before\n.*\nfour\nafter$/)
    assert.equal(aiTarget(select(state, "two", "two "), extensions)!.focus, "two")
    const several = aiTarget(select(state, "two", "four"), extensions)!
    assert.deepEqual([several.blockIds, several.selected, several.focus], [["b1", "b2"], "one two three\n\nfour", "two three\nfour"])
    const all = aiTarget(state.apply(state.tr.setSelection(TextSelection.create(state.doc, 1, state.doc.content.size - 1))), extensions)!
    assert.deepEqual([all.blockIds, all.focus, all.nearby], [["b0", "b1", "b2", "b3"], "", ""])
    const end = state.apply(state.tr.setSelection(TextSelection.create(state.doc, state.doc.content.size - 1)))
    assert.equal(aiTarget(end, extensions), null)
    assert.equal(aiTarget(page(p(t("x".repeat(8001)))), extensions)!.tooLong, true)
})

test("one list item targets its list; a formula or the block menu works without a text cursor", () => {
    const state = page(list("bulletList", li(p(t("one"))), li(p(t("two")))), { type: "blockMath", attrs: { latex: "x^2" } })
    const item = aiTarget(select(state, "two"), extensions)!
    assert.deepEqual([item.blockIds, item.selected, item.focus], [["b0"], "- one\n- two", "two"])
    assert.equal(aiTarget(state, extensions, 1)!.focus, "one")
    assert.equal(aiTarget(state, extensions, 0)!.focus, "")
    assert.equal(aiTarget(state, extensions, state.doc.child(0).nodeSize)!.selected, "$$\nx^2\n$$")
})

test("only a mermaid block becomes a diagram", () => {
    const kinds = (text: string) => markdownToBlocks(text, extensions).map((b) => b.type)
    assert.deepEqual(kinds("Here:\n\n```mermaid\nmindmap\n  root((A))\n```\n\nand\n\n```js\nx\n```"), ["paragraph", "diagram", "paragraph", "codeBlock"])
    assert.deepEqual(kinds("```mermaidx\na\n```"), ["codeBlock"])
})

test("AI isn't asked about a quiz or cards alone, and reads a diagram as its text", () => {
    const state = page(p(t("first")), { type: "quizBlock", attrs: { quizId: "quiz_1" } }, p(t("last")))
    assert.equal(aiTarget(state, extensions, state.doc.child(0).nodeSize), null)
    const over = aiTarget(select(state, "first", "last"), extensions)!
    assert.deepEqual([over.blockIds.length, over.rewritable], [3, false])
    const drawn = aiTarget(page({ type: "diagram", attrs: { code: "flowchart TD\n A --> B" } }), extensions, 0)!
    assert.deepEqual([drawn.selected, drawn.focus, drawn.rewritable], ["```mermaid\nflowchart TD\n A --> B\n```", "", true])
})

test("card ids from pasted content are checked", () => {
    assert.deepEqual(readCardIds(["a", 1, "", null, "b"]), ["a", "b"])
    assert.deepEqual(readCardIds("a"), [])
    assert.equal(readCardIds(Array(50).fill("a")).length, 12)
})

const suggestion = { block_ids: ["b1", "b2"], original: "one\n\n**two**" }
const start = () => page(p(t("zero")), p(t("one")), p(t("two", "bold")), p(t("end")))

test("accepting replaces the blocks and keeps the first one's id", () => {
    const state = start()
    const next = state.apply(applySuggestion(state, suggestion, "# New\n\n- a\n- b\n\ntext", extensions)!)
    assert.deepEqual(next.doc.content.content.map((n) => n.type.name), ["paragraph", "heading", "bulletList", "paragraph", "paragraph"])
    assert.equal(next.doc.child(1).attrs.id, "b1")
    assert.equal(blocksToMarkdown([next.doc.child(4).toJSON()], extensions), "end")
})

test("a suggestion is refused once its text was edited, formatted, moved or deleted", () => {
    const state = start()
    const refused = (change: (s: EditorState) => EditorState) => assert.equal(applySuggestion(change(state), suggestion, "x", extensions), null)
    const block = (id: string) => findBlocks(state.doc, [id])!
    refused((s) => s.apply(s.tr.insertText("!", block("b1").from + 1)))
    refused((s) => s.apply(s.tr.addMark(block("b1").from + 1, block("b1").to - 1, schema.marks.underline.create())))
    refused((s) => s.apply(s.tr.delete(block("b2").from, block("b2").to)))
    refused((s) => s.apply(s.tr.insert(block("b2").from, schema.nodes.paragraph.create({ id: "new" }))))
    refused((s) => s.apply(s.tr.delete(block("b2").from, block("b2").to).insert(0, block("b2").nodes[0])))
    assert.ok(applySuggestion(state, suggestion, "x", extensions))
})

test("a card can be rated on its day or after, by the student's own calendar", () => {
    const evening = new Date(2026, 11, 22, 23, 30)
    assert.deepEqual([null, undefined, "2026-12-21", "2026-12-22", "2026-12-23"].map((day) => isDue(day, evening)), [true, true, true, true, false])
})
