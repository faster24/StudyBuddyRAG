import type { Editor, JSONContent } from "@tiptap/core"
import { TextSelection } from "@tiptap/pm/state"

import type { InsertItem } from "./insertItems"

const LIST_ITEMS = ["listItem", "taskItem"]
const CONVERTIBLE = ["paragraph", "heading", "blockquote", "codeBlock", "bulletList", "orderedList", "taskList", ...LIST_ITEMS]

/** Where the block holding the cursor starts: the list item it's in, or else the top-level block. */
export function currentBlock(editor: Editor): number {
    const { $from } = editor.state.selection
    for (let depth = $from.depth; depth > 1; depth--) {
        if (LIST_ITEMS.includes($from.node(depth).type.name)) return $from.before(depth)
    }
    return $from.depth ? $from.before(1) : $from.pos
}

export const canTurnInto = (editor: Editor, pos: number): boolean =>
    CONVERTIBLE.includes(editor.state.doc.nodeAt(pos)?.type.name ?? "")

/** Swap a block with the one before (-1) or after (1) it. False at either end. */
export function moveBlock(editor: Editor, pos: number, by: -1 | 1): boolean {
    const { doc, tr, selection } = editor.state
    const $pos = doc.resolve(pos)
    const node = $pos.nodeAfter
    const neighbour = by < 0 ? $pos.nodeBefore : node && $pos.parent.maybeChild($pos.index() + 1)
    if (!node || !neighbour) return false
    const target = pos + by * neighbour.nodeSize
    tr.delete(pos, pos + node.nodeSize).insert(target, node)
    const offset = selection.from - pos
    const cursor = target + (offset > 0 && offset < node.nodeSize ? offset : 1)
    tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(cursor, tr.doc.content.size)))).scrollIntoView()
    editor.view.dispatch(tr)
    return true
}

const withoutIds = (node: JSONContent): JSONContent =>
    ({ ...node, attrs: { ...node.attrs, id: null }, content: node.content?.map(withoutIds) })

export function duplicateBlock(editor: Editor, pos: number) {
    const { doc, schema, tr } = editor.state
    const node = doc.nodeAt(pos)
    // Cleared ids are filled in again by UniqueID; it doesn't notice copies made this way
    if (node) editor.view.dispatch(tr.insert(pos + node.nodeSize, schema.nodeFromJSON(withoutIds(node.toJSON()))))
}

export function deleteBlock(editor: Editor, pos: number) {
    const { doc, schema, tr } = editor.state
    let $pos = doc.resolve(pos)
    // The only item in a list takes the list with it, since an empty list isn't valid
    while ($pos.depth > 0 && $pos.parent.childCount === 1) $pos = doc.resolve($pos.before())
    const node = $pos.nodeAfter
    if (!node) return
    const end = $pos.pos + node.nodeSize
    if (doc.childCount === 1 && $pos.depth === 0) tr.replaceWith($pos.pos, end, schema.nodes.paragraph.create())
    else tr.delete($pos.pos, end)
    editor.view.dispatch(tr)
}

export function turnInto(editor: Editor, pos: number, item: InsertItem) {
    const chain = editor.chain().focus().command(({ tr }) => {
        tr.setSelection(TextSelection.near(tr.doc.resolve(pos + 1)))
        return true
    })
    item.run(chain.clearNodes()).run()
}
