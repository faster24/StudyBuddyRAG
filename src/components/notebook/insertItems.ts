import type { ComponentType } from "react"
import type { ChainedCommands, Editor } from "@tiptap/core"
import { Code, Heading1, Heading2, Heading3, Layers3, List, ListChecks, ListOrdered, Minus, Pilcrow, Quote, Sigma, Sparkles, Star, Table, Workflow } from "lucide-react"

import { askAi } from "./askAi"
import { makeStudy, type StudyKind } from "./study"

export type InsertItem = {
    title: string
    keywords: string
    icon: ComponentType<{ className?: string }>
    run: (chain: ChainedCommands) => ChainedCommands
    // Offered in "Turn into" as well as when inserting
    turnInto?: boolean
}

// The editor's DOM fires this when "Favorite" is chosen; PageEditor opens the picker
export const PICK_FAVORITE_EVENT = "notebook:pick-favorite"

// Asks for a topic; what's made goes where the cursor is now, however far it has moved by then
const study = (kind: StudyKind) => (c: ChainedCommands) => c.command(({ editor, dispatch }) => {
    if (dispatch) queueMicrotask(() => {
        const { $from } = editor.state.selection
        makeStudy(editor as Editor, { kind, text: "", belowId: ($from.depth ? $from.node(1) : $from.nodeAfter)?.attrs.id ?? null })
    })
    return true
})

// One list for the slash menu, the Insert button and "Turn into"
export const insertItems: InsertItem[] = [
    { title: "Text", keywords: "paragraph plain", icon: Pilcrow, turnInto: true, run: (c) => c.setParagraph() },
    { title: "Heading 1", keywords: "h1 title", icon: Heading1, turnInto: true, run: (c) => c.setHeading({ level: 1 }) },
    { title: "Heading 2", keywords: "h2", icon: Heading2, turnInto: true, run: (c) => c.setHeading({ level: 2 }) },
    { title: "Heading 3", keywords: "h3", icon: Heading3, turnInto: true, run: (c) => c.setHeading({ level: 3 }) },
    { title: "Bulleted list", keywords: "unordered points", icon: List, turnInto: true, run: (c) => c.toggleBulletList() },
    { title: "Numbered list", keywords: "ordered steps", icon: ListOrdered, turnInto: true, run: (c) => c.toggleOrderedList() },
    { title: "To-do list", keywords: "task checkbox", icon: ListChecks, turnInto: true, run: (c) => c.toggleTaskList() },
    { title: "Quote", keywords: "blockquote", icon: Quote, turnInto: true, run: (c) => c.toggleBlockquote() },
    { title: "Code", keywords: "codeblock snippet", icon: Code, turnInto: true, run: (c) => c.toggleCodeBlock() },
    { title: "Table", keywords: "grid rows columns", icon: Table, run: (c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }) },
    { title: "Formula", keywords: "math latex equation", icon: Sigma, run: (c) => c.insertContent({ type: "blockMath", attrs: { latex: "" } }) },
    { title: "Formula in text", keywords: "inline math latex equation", icon: Sigma, run: (c) => c.insertContent({ type: "inlineMath", attrs: { latex: "" } }) },
    {
        title: "Favorite", keywords: "saved answer passage source star", icon: Star,
        run: (c) => c.command(({ editor, dispatch }) => {
            // After this command finishes, so the picker opens on the page as it then is
            if (dispatch) queueMicrotask(() => editor.view.dom.dispatchEvent(new Event(PICK_FAVORITE_EVENT)))
            return true
        }),
    },
    {
        title: "Write with AI", keywords: "ask generate draft", icon: Sparkles,
        run: (c) => c.command(({ editor, dispatch }) => {
            if (dispatch) queueMicrotask(() => askAi(editor as Editor, { view: "write", target: null }))
            return true
        }),
    },
    { title: "Quiz", keywords: "test questions multiple choice", icon: ListChecks, run: study("quiz") },
    { title: "Flashcards", keywords: "cards review memorise", icon: Layers3, run: study("flashcards") },
    { title: "Diagram", keywords: "mermaid flowchart mindmap chart", icon: Workflow, run: (c) => c.insertContent({ type: "diagram", attrs: { code: "" } }) },
    { title: "Divider", keywords: "line rule separator", icon: Minus, run: (c) => c.setHorizontalRule() },
]

export const searchInsertItems = (query: string): InsertItem[] => {
    // A space closes the slash menu, so "/heading2" has to find "Heading 2"
    const q = query.toLowerCase()
    return insertItems.filter((item) => `${item.title.replaceAll(" ", "")} ${item.title} ${item.keywords}`.toLowerCase().includes(q))
}
