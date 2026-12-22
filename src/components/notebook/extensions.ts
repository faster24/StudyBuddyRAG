import { Extension, getSchema, InputRule, mergeAttributes, Node, type JSONContent } from "@tiptap/core"
import { TaskItem, TaskList } from "@tiptap/extension-list"
import { TableKit } from "@tiptap/extension-table"
import { generateUniqueIds, UniqueID } from "@tiptap/extension-unique-id"
import { Placeholder } from "@tiptap/extensions"
import { ReactNodeViewRenderer, ReactRenderer } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { Suggestion } from "@tiptap/suggestion"

import { currentBlock, moveBlock } from "./blockActions"
import { searchInsertItems, type InsertItem } from "./insertItems"
import MathView from "./MathView"
import SlashMenu, { type SlashMenuHandle } from "./SlashMenu"

// Own math nodes: @tiptap/extension-mathematics doesn't support the KaTeX version used here
const mathNode = (name: string, inline: boolean) =>
    Node.create({
        name,
        group: inline ? "inline" : "block",
        inline,
        atom: true,
        addAttributes: () => ({
            latex: {
                default: "",
                parseHTML: (element: HTMLElement) => element.getAttribute("data-latex") ?? "",
                renderHTML: (attributes: Record<string, unknown>) => ({ "data-latex": attributes.latex }),
            },
        }),
        parseHTML: () => [{ tag: `${inline ? "span" : "div"}[data-type="${name}"]` }],
        renderHTML: ({ node, HTMLAttributes }) =>
            [inline ? "span" : "div", mergeAttributes(HTMLAttributes, { "data-type": name }), String(node.attrs.latex)],
        renderText: ({ node }) => (inline ? `$${node.attrs.latex}$` : `$$${node.attrs.latex}$$`),
        addNodeView: () => ReactNodeViewRenderer(MathView),
        addInputRules() {
            // $x^2$ becomes a formula. No space just inside the signs, so "$5 and $10" stays text
            return inline ? [new InputRule({
                find: /\$([^\s$](?:[^$\n]*[^\s$])?)\$$/,
                handler: ({ state, range, match }) => {
                    state.tr.replaceWith(range.from, range.to, this.type.create({ latex: match[1] }))
                },
            })] : []
        },
    })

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

const HTTP_URL = /^https?:\/\//i

// No image node: pasted images are dropped, because loading a remote image can leak data
export const extensions = [
    StarterKit.configure({
        link: {
            openOnClick: false,
            defaultProtocol: "https",
            isAllowedUri: (url, { defaultValidate }) => HTTP_URL.test(url) && defaultValidate(url),
            HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
        },
    }),
    TaskList,
    TaskItem.configure({ nested: true }),
    TableKit,
    mathNode("inlineMath", true),
    mathNode("blockMath", false),
    Placeholder.configure({ placeholder: "Write, or type / for blocks" }),
    // Page AI will attach conversations to these ids
    UniqueID.configure({
        types: ["paragraph", "heading", "blockquote", "codeBlock", "bulletList", "orderedList", "taskList", "listItem",
            "taskItem", "table", "horizontalRule", "blockMath"],
    }),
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
