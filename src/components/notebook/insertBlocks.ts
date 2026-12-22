import type { Editor, JSONContent } from "@tiptap/core"
import { closeHistory } from "@tiptap/pm/history"
import { TextSelection } from "@tiptap/pm/state"

import { findBlocks } from "./aiTarget"
import type { NoteSource } from "./nodes"

export const sourceNoteBlock = (sources: NoteSource[]): JSONContent => ({ type: "sourceNote", attrs: { sources } })

/**
 * Put blocks below a top-level block, never inside a list or table, as one undo step. That block is the one
 * with the cursor, or the one with `belowId`; if that's gone, the end of the page.
 */
export function insertBlocks(editor: Editor, blocks: JSONContent[], belowId?: string | null) {
    const { doc, schema, selection: { $from }, tr } = editor.state
    const nodes = blocks.map((n) => schema.nodeFromJSON(n))
    const start = belowId
        ? findBlocks(doc, [belowId])?.from ?? doc.content.size - (doc.lastChild?.nodeSize ?? 0)
        : $from.depth ? $from.before(1) : $from.pos
    const current = doc.nodeAt(start)
    const end = start + (current?.nodeSize ?? 0)
    const from = current?.type.name === "paragraph" && !current.content.size ? start : end
    // The cursor needs somewhere to land below the insert
    if (end >= doc.content.size) nodes.push(schema.nodes.paragraph.create())
    tr.replaceWith(from, end, nodes)
    const below = from + nodes.reduce((size, n) => size + n.nodeSize, 0) - (end >= doc.content.size ? 1 : 0)
    tr.setSelection(TextSelection.near(tr.doc.resolve(below))).scrollIntoView()
    editor.view.dispatch(closeHistory(tr))
}
