import assert from "node:assert/strict"
import { test } from "node:test"

import { noteToPage, pageToNote, splitProperties } from "../src/lib/noteFormat.ts"

const keeps = (note: string) => {
    const page = noteToPage(note)
    assert.equal(page.lost, null, note)
    return pageToNote(page.content, page.properties)
}
const loses = (note: string) => assert.notEqual(noteToPage(note).lost, null, note)

test("properties come back exactly, whatever is in them", () => {
    for (const note of ["---\ntags: [a, b]\nx: \"1: 2\"\n---\n\n# Hi\n", "---\n---\ntext\n", "---\r\na: 1\r\n---\r\ntext\n"]) {
        const { properties, body } = splitProperties(note)
        assert.equal(properties + body, note)
        assert.ok(properties)
        assert.ok(keeps(note).startsWith(properties))
    }
    assert.equal(splitProperties("text\n\n---\n\nmore\n---\n").properties, "")
})

test("ordinary notes can be edited, and come back stable", () => {
    for (const note of [
        "# A\n\ntext *it* __b__ `c`\nsoft line\n\n* x\n* y\n    * z\n\n1) one\n2) two\n",
        "| a | b |\n|:--|--:|\n| 1 | 2 |\n",
        "a\n\n***\n\nTitle\n===\n\nOther\n---\n",
        "- [ ] a\n- [x] b\n  - [ ] c\n",
        "```js\nconst a_b = `x`  \n\n\ty\n```\n\n~~~\n# not a heading\n~~~\n",
        "[[Link|alias]] #tag ==hi== %%c%% ![[other note]]\n",
        "> [!note] Title\n> body\n",
        "Inline $a_b^2$ and\n\n$$\nx_1 * y\n$$\n",
        "```mermaid\nflowchart LR\n  A --> B\n```\n",
        "- item with spaces after it.  \n- next  \n\nend  \n",
        "| a | b |\n|---|---|\n| 1 | 2 |\na line right under it\n",
        "one\n\n\n\n\ntwo \n \nthree\n",
        "first  \nsecond after a break\n",
        "", "\n\n",
    ]) {
        const once = keeps(note)
        assert.equal(keeps(once), once)
    }
})

test("writing a note back adds no clutter", () => {
    assert.equal(keeps("use my_var_name & x < y, see https://a.example/b_c\n"), "use my_var_name & x < y, see https://a.example/b_c\n")
    assert.equal(keeps("ssh -t host  > /a_b/c\n\n\n\nhttps://a.example/b_c#d_e\n"), "ssh -t host  > /a_b/c\n\n\n\nhttps://a.example/b_c#d_e\n")
    assert.equal(keeps("[[Some note]] and [x]\n"), "[[Some note]] and [x]\n")
})

test("anything that would be lost makes the page read-only, with a reason", () => {
    assert.equal(noteToPage("see ![alt](https://x.example/z.png)").lost, "It has images.")
    assert.equal(noteToPage("text[^1]\n\n[^1]: foot\n").lost, "It has footnotes.")
    loses("[ref][1]\n\n[1]: http://a.example\n")
    loses("[x](javascript:alert(1))\n")
})

test("a line break inside a paragraph is kept", () => {
    assert.match(keeps("first  \nsecond\n"), /first(?: {2}|\\)\nsecond/)
})

test("study blocks survive the trip and are readable in Obsidian", () => {
    const content = { type: "doc", content: [
        { type: "paragraph", content: [{ type: "text", text: "Before" }] },
        { type: "quizBlock", attrs: { quizId: "quiz_1", id: "b1" } },
        { type: "flashcardsBlock", attrs: { cardIds: ["c1", "c2"] } },
        { type: "sourceNote", attrs: { sources: [{ label: "A \"b\" ``` c", doc_id: "d", page: 2, chunk_index: 0 }] } },
        { type: "paragraph" },
    ] }
    const note = pageToNote(content)
    assert.match(note, /```studybuddy\n\{"quiz":"quiz_1"\}\n```/)
    const back = noteToPage(note)
    assert.equal(back.lost, null)
    assert.deepEqual(back.content.content?.map((b) => b.type), ["paragraph", "quizBlock", "flashcardsBlock", "sourceNote"])
    assert.deepEqual(back.content.content?.[2].attrs?.cardIds, ["c1", "c2"])
    assert.equal(pageToNote(back.content), note)
})
