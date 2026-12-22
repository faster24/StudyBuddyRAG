import { Extension, getSchema, type JSONContent } from "@tiptap/core"
import { generateUniqueIds, UniqueID } from "@tiptap/extension-unique-id"
import { Placeholder } from "@tiptap/extensions"
import { ReactNodeViewRenderer, ReactRenderer } from "@tiptap/react"
import { Suggestion } from "@tiptap/suggestion"

import { currentBlock, moveBlock } from "./blockActions"
import DiagramView from "./DiagramView"
import FlashcardsBlockView from "./FlashcardsBlockView"
import { searchInsertItems, type InsertItem } from "./insertItems"
import MathView from "./MathView"
import { blockMath, blockTypes, diagram, flashcardsBlock, inlineMath, quizBlock, sourceNote, textExtensions } from "./nodes"
import QuizBlockView from "./QuizBlockView"
import SlashMenu, { type SlashMenuHandle } from "./SlashMenu"
import SourceNoteView from "./SourceNoteView"

const SlashCommand = Extension.create({
    name: "slashCommand",
    addKeyboardShortcuts() {
        return {
            "Mod-Shift-ArrowUp": () => moveBlock(this.editor, currentBlock(this.editor), -1),
            "Mod-Shift-ArrowDown": () => moveBlock(this.editor, currentBlock(this.editor), 1),
        }
    },
    addProseMirrorPlugins() {
        return [Suggestion<InsertItem, InsertItem>({
            editor: this.editor,
            char: "/",
            allow: ({ state }) => !state.selection.$from.parent.type.spec.code,
            items: ({ query }) => searchInsertItems(query),
            command: ({ editor, range, props }) => props.run(editor.chain().focus().deleteRange(range)).run(),
            render: () => {
                let menu: ReactRenderer<SlashMenuHandle> | null = null
                let unmount: (() => void) | null = null
                return {
                    onStart: (props) => {
                        menu = new ReactRenderer(SlashMenu, { editor: props.editor, props: { items: props.items, command: props.command } })
                        menu.element.style.zIndex = "50"
                        unmount = props.mount(menu.element)
                    },
                    onUpdate: (props) => menu?.updateProps({ items: props.items, command: props.command }),
                    onKeyDown: ({ event }) => menu?.ref?.onKeyDown(event) ?? false,
                    onExit: () => {
                        unmount?.()
                        menu?.destroy()
                        menu = null
                    },
                }
            },
        })]
    },
})

// Keys and clicks on a block's own controls stay there. Left to the editor, Enter on a link would type into the page
const ownControls = {
    stopEvent: ({ event }: { event: Event }) =>
        !/^(drag|drop)/.test(event.type) && Boolean((event.target as Element | null)?.closest?.("button, a, input, textarea")),
}

export const extensions = [
    ...textExtensions,
    inlineMath.extend({ addNodeView: () => ReactNodeViewRenderer(MathView) }),
    blockMath.extend({ addNodeView: () => ReactNodeViewRenderer(MathView) }),
    sourceNote.extend({ addNodeView: () => ReactNodeViewRenderer(SourceNoteView, ownControls) }),
    quizBlock.extend({ addNodeView: () => ReactNodeViewRenderer(QuizBlockView, ownControls) }),
    flashcardsBlock.extend({ addNodeView: () => ReactNodeViewRenderer(FlashcardsBlockView, ownControls) }),
    diagram.extend({ addNodeView: () => ReactNodeViewRenderer(DiagramView, ownControls) }),
    Placeholder.configure({ placeholder: "Write, or type / for blocks" }),
    // Page AI will attach conversations to these ids
    UniqueID.configure({ types: blockTypes }),
    SlashCommand,
]

/** Stored content made ready for the editor, or null if this version of the app can't fully read it. */
export function prepareContent(content: unknown): JSONContent | null {
    const doc = content as JSONContent
    try {
        getSchema(extensions).nodeFromJSON(doc).check()
    } catch {
        return null
    }
    // The editor would make both changes itself on load, marking an untouched page as unsaved
    const endsInText = doc.content?.at(-1)?.type === "paragraph"
    return generateUniqueIds(endsInText ? doc : { ...doc, content: [...(doc.content ?? []), { type: "paragraph" }] }, extensions)
}
