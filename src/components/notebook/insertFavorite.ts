import type { Editor, JSONContent } from "@tiptap/core"
import { closeHistory } from "@tiptap/pm/history"
import { TextSelection } from "@tiptap/pm/state"

import { markdownToBlocks, textToParagraphs } from "@/lib/markdownToBlocks"
import { describeSource, sourceLabel } from "@/lib/sources"
import type { ChatSource, Favorite } from "@/types/type.ts"
import { extensions } from "./extensions"
import type { NoteSource } from "./nodes"

function noteSources(favorite: Favorite): NoteSource[] {
    const byLabel = new Map<string, NoteSource>()
    for (const source of favorite.sources) {
        const label = source.doc_id ? sourceLabel(source) : describeSource(source as ChatSource)
        if (!byLabel.has(label)) {
            byLabel.set(label, { label, doc_id: source.doc_id ?? null, page: source.page ?? null, chunk_index: source.chunk_index ?? null })
        }
    }
    return [...byLabel.values()]
}

/** Put a copy of the favorite below the current top-level block (never inside a list or table), as one undo step. */
export function insertFavorite(editor: Editor, favorite: Favorite) {
    const { doc, schema, selection: { $from }, tr } = editor.state
    const blocks: JSONContent[] = favorite.kind === "chat"
        ? markdownToBlocks(favorite.text, extensions)
        : [{ type: "blockquote", content: textToParagraphs(favorite.text) }]
    const nodes = [...blocks, { type: "sourceNote", attrs: { sources: noteSources(favorite) } }].map((n) => schema.nodeFromJSON(n))

    const start = $from.depth ? $from.before(1) : $from.pos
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
