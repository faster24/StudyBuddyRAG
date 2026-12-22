// What page AI works on, and putting its answer in the page. No React or "@/" imports, so tests can run it in plain Node.
import type { Extensions } from "@tiptap/core"
import type { Node } from "@tiptap/pm/model"
import type { EditorState, Transaction } from "@tiptap/pm/state"

import { blocksToMarkdown, canRewrite } from "../../lib/blocksToMarkdown.ts"
import { markdownToBlocks } from "../../lib/markdownToBlocks.ts"

export const MAX_SELECTED = 8000
const NEARBY = 1900 // each side; the server takes 4,000 in all

export type AiTarget = {
    blockIds: string[]
    // The whole blocks, as Markdown
    selected: string
    // The part of them the student selected, when it isn't everything
    focus: string
    nearby: string
    tooLong: boolean
    rewritable: boolean
}

export type Suggestion = { block_ids: string[]; original: string }

const textOf = (doc: Node, from: number, to: number) =>
    doc.textBetween(from, to, "\n", (leaf) => (leaf.attrs.latex ? `$${leaf.attrs.latex}$` : String(leaf.attrs.code ?? ""))).trim()

// Half of an emoji cut in two isn't valid text, and the server would refuse the request
const whole = (text: string) => text.replace(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/g, "")

// A quiz or set of cards has no text on the page for AI to read
const isEmpty = (node: Node) =>
    ["quizBlock", "flashcardsBlock"].includes(node.type.name) || (!node.isAtom && !node.textContent.trim() && !node.content.size)

/** The top-level blocks touched by the selection, or by the block at `pos`. Null if there's no content there. */
export function aiTarget({ doc, selection }: EditorState, extensions: Extensions, pos?: number): AiTarget | null {
    const $from = pos === undefined ? selection.$from : doc.resolve(pos)
    let first = $from.index(0)
    let last = pos === undefined ? selection.$to.indexAfter(0) - 1 : first
    if (pos === undefined && selection.empty) last = first
    while (first <= last && (!doc.maybeChild(first) || isEmpty(doc.child(first)))) first++
    while (last >= first && (!doc.maybeChild(last) || isEmpty(doc.child(last)))) last--
    if (first > last) return null

    const nodes: Node[] = []
    let start = 0
    let end = 0
    doc.forEach((node, offset, i) => {
        if (i === first) start = offset
        if (i < first || i > last) return
        nodes.push(node)
        end = offset + node.nodeSize
    })

    let focus = ""
    if (pos !== undefined || selection.empty) {
        // One item of a list: the list is the block, the item is what it's about
        const $pos = pos === undefined ? $from : doc.resolve(pos + 1)
        for (let depth = $pos.depth; depth > 1 && !focus; depth--) {
            if (["listItem", "taskItem"].includes($pos.node(depth).type.name)) focus = textOf(doc, $pos.start(depth), $pos.end(depth))
        }
    } else {
        focus = textOf(doc, Math.max(selection.from, start), Math.min(selection.to, end))
    }
    if (focus === textOf(doc, start, end)) focus = ""

    const blocks = nodes.map((node) => node.toJSON())
    const selected = blocksToMarkdown(blocks, extensions)
    const before = whole(textOf(doc, 0, start).slice(-NEARBY))
    const after = whole(textOf(doc, end, doc.content.size).slice(0, NEARBY))
    return {
        blockIds: nodes.map((node) => String(node.attrs.id)),
        selected: selected || textOf(doc, start, end),
        focus,
        nearby: before || after ? `${before}\n(the text is here)\n${after}`.trim() : "",
        tooLong: selected.length > MAX_SELECTED,
        rewritable: canRewrite(blocks, extensions),
    }
}

/** Where these blocks are now, or null unless all of them are still there, together and in order. */
export function findBlocks(doc: Node, ids: string[]): { from: number; to: number; nodes: Node[] } | null {
    const all: { node: Node; offset: number }[] = []
    doc.forEach((node, offset) => all.push({ node, offset }))
    const first = all.findIndex(({ node }) => node.attrs.id === ids[0])
    const found = first < 0 ? [] : all.slice(first, first + ids.length)
    if (!ids.length || found.length !== ids.length || found.some(({ node }, i) => node.attrs.id !== ids[i])) return null
    const last = found[found.length - 1]
    return { from: found[0].offset, to: last.offset + last.node.nodeSize, nodes: found.map(({ node }) => node) }
}

/** The change that accepts a suggestion, or null if the student has since changed the text it was made for. */
export function applySuggestion(state: EditorState, suggestion: Suggestion, content: string, extensions: Extensions): Transaction | null {
    const found = findBlocks(state.doc, suggestion.block_ids)
    if (!found) return null
    const current = found.nodes.map((node) => node.toJSON())
    if (blocksToMarkdown(current, extensions) !== suggestion.original || !canRewrite(current, extensions)) return null
    // The first block keeps its id, so conversations about it stay attached
    const nodes = markdownToBlocks(content, extensions).map((block, i) =>
        state.schema.nodeFromJSON(i ? block : { ...block, attrs: { ...block.attrs, id: suggestion.block_ids[0] } }))
    return state.tr.replaceWith(found.from, found.to, nodes)
}
