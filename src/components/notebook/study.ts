// Making quizzes and cards from a page, and pointing blocks at them.
import type { Editor } from "@tiptap/core"
import { closeHistory } from "@tiptap/pm/history"

import type { AiTarget } from "./aiTarget"

// The editor's DOM fires this when a quiz or cards are asked for; PageEditor opens the panel
export const MAKE_STUDY_EVENT = "notebook:make-study"

export type StudyKind = "quiz" | "flashcards"

// `text` is what it's about, or empty to ask for a topic; `belowId` is the block it goes under
export type StudyRequest = { kind: StudyKind; text: string; belowId: string | null }

export const makeStudy = (editor: Editor, request: StudyRequest) =>
    editor.view.dom.dispatchEvent(new CustomEvent<StudyRequest>(MAKE_STUDY_EVENT, { detail: request }))

export const makeStudyFrom = (editor: Editor, kind: StudyKind, target: AiTarget) =>
    makeStudy(editor, { kind, text: target.focus || target.selected, belowId: target.blockIds.at(-1) ?? null })

/** Whether a card can be rated now. No day means it was made before scheduling existed. */
export const isDue = (dueDay: string | null | undefined, now = new Date()): boolean => {
    const two = (n: number) => String(n).padStart(2, "0")
    return !dueDay || dueDay <= `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

/** Point the block with this id at something new, as one undo step. False if it's gone, or the page was closed. */
export function repoint(editor: Editor, blockId: string, attributes: Record<string, unknown>): boolean {
    if (editor.isDestroyed) return false
    let at = -1
    editor.state.doc.descendants((node, pos) => {
        if (node.attrs.id === blockId) at = pos
        return at < 0
    })
    const node = at < 0 ? null : editor.state.doc.nodeAt(at)
    if (!node) return false
    editor.view.dispatch(closeHistory(editor.state.tr.setNodeMarkup(at, undefined, { ...node.attrs, ...attributes })))
    return true
}
