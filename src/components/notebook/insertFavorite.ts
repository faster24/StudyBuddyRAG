import type { Editor, JSONContent } from "@tiptap/core"

import { markdownToBlocks, textToParagraphs } from "@/lib/markdownToBlocks"
import { describeSource, sourceLabel } from "@/lib/sources"
import type { ChatSource, Favorite } from "@/types/type.ts"
import { extensions } from "./extensions"
import { insertBlocks, sourceNoteBlock } from "./insertBlocks"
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

/** Put a copy of the favorite, with its source line, below the block with the cursor. */
export function insertFavorite(editor: Editor, favorite: Favorite) {
    const blocks: JSONContent[] = favorite.kind === "chat"
        ? markdownToBlocks(favorite.text, extensions)
        : [{ type: "blockquote", content: textToParagraphs(favorite.text) }]
    insertBlocks(editor, [...blocks, sourceNoteBlock(noteSources(favorite))])
}
