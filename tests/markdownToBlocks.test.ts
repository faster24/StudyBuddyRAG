import assert from "node:assert/strict"
import { test } from "node:test"
import { getSchema, Node, type JSONContent } from "@tiptap/core"

import { blockMath, inlineMath, readSources, sourceNote, textExtensions } from "../src/components/notebook/nodes.ts"
import { markdownToBlocks } from "../src/lib/markdownToBlocks.ts"

const extensions = [...textExtensions, inlineMath, blockMath, sourceNote]
const schema = getSchema(extensions)
const convert = (markdown: string) => {
    const blocks = markdownToBlocks(markdown, extensions)
    schema.nodeFromJSON({ type: "doc", content: blocks }).check()
    return blocks
}
const types = (markdown: string) => convert(markdown).map((b) => b.type)
const text = (nodes: JSONContent[]): string => nodes.map((n) => n.text ?? text(n.content ?? [])).join("")

test("structure a tutor writes becomes the matching blocks", () => {
    assert.deepEqual(types("## Krebs\n\nThe **cycle**:\n\n1. one\n   - nested\n2. two\n\n> note\n\n```py\nx=1\n```\n\n---\n\n- [x] done\n\n| a | b |\n|---|---|\n| 1 | $x^2$ |"),
        ["heading", "paragraph", "orderedList", "blockquote", "codeBlock", "horizontalRule", "taskList", "table"])
    assert.deepEqual(types("- a\n\n- b\n\n  more b"), ["bulletList"])
    assert.match(JSON.stringify(convert("| a |\n|---|\n| $x^2$ |")), /"inlineMath"/)
})

test("both math styles become formulas; prices and code don't", () => {
    const json = JSON.stringify(convert("Mass $m^2$ and \\(n\\) cost $5 and $10. `$x$`\n\n$$\n\\frac{a}{b}\n$$\n\n\\[ c \\]"))
    assert.equal(json.match(/"inlineMath"/g)?.length, 2)
    assert.equal(json.match(/"blockMath"/g)?.length, 2)
    assert.match(json, /cost \$5 and \$10/)
    assert.match(json, /"text":"\$x\$"/)
})

test("code with other formatting stays valid", () => {
    for (const md of ["**bold `code`**", "[`x`](https://a.example)", "- **`a`** b", "# **`f(x)`**"]) {
        assert.doesNotMatch(JSON.stringify(convert(md)), /"content":\[\{"type":"text","text":"\*\*/)
    }
    assert.equal(text(convert("**bold `code`**")), "bold code")
})

test("images are dropped, and unsafe links and HTML become plain text", () => {
    assert.deepEqual(convert("![pic](https://evil.example/x.png)"), [{ type: "paragraph", content: [{ type: "text", text: "pic" }] }])
    const links = JSON.stringify(convert("[bad](javascript:alert(1)) [good](https://good.example/a) see ![z](https://evil.example/i)"))
    assert.doesNotMatch(links, /javascript|evil/)
    assert.match(links, /good\.example/)
    assert.equal(text(convert("a <b>c</b> <img src=x onerror=y>")), "a <b>c</b> <img src=x onerror=y>")
})

test("nothing at all is one empty paragraph, and a failed conversion falls back to paragraphs", () => {
    assert.deepEqual(convert(""), [{ type: "paragraph" }])
    // Turns "# ..." into a block the editor doesn't know
    const broken = Node.create({
        name: "broken", group: "block", markdownTokenName: "broken", parseMarkdown: () => ({ type: "unknown" }),
        markdownTokenizer: { name: "broken", level: "block", start: () => 0, tokenize: (md: string) => /^# .*\n*/.test(md) ? { type: "broken", raw: /^# .*\n*/.exec(md)![0] } : undefined },
    })
    assert.deepEqual(markdownToBlocks("# one\n\ntwo", [...textExtensions, broken]).map((b) => b.type), ["paragraph", "paragraph"])
})

test("malformed sources are ignored", () => {
    assert.deepEqual(readSources([{ label: "A.pdf", doc_id: 5, page: 2 }, "x", null, { doc_id: "d" }]), [{ label: "A.pdf", doc_id: null, page: 2, chunk_index: null }])
    assert.deepEqual(readSources("x"), [])
})
