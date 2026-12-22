import type { Editor } from "@tiptap/core"

import type { StartThread } from "@/services/notebookAiService"
import type { AiAction } from "@/types/type.ts"
import type { AiTarget } from "./aiTarget"

// The editor's DOM fires this when an AI action is chosen; PageEditor opens the panel
export const ASK_AI_EVENT = "notebook:ask-ai"

export type AiRequest = { view: AiAction | "threads"; target: AiTarget | null }

export const askAi = (editor: Editor, request: AiRequest) =>
    editor.view.dom.dispatchEvent(new CustomEvent<AiRequest>(ASK_AI_EVENT, { detail: request }))

export const actionLabels: Record<AiAction, string> = {
    explain: "Explain", rewrite: "Rewrite", shorten: "Make shorter", example: "Give an example", translate: "Translate",
    quiz: "Quiz me", ask: "Ask about this", write: "Write with AI",
    diagram: "Make a diagram", fix: "Fix diagram",
}

export const changesText = (action: AiAction) => ["rewrite", "shorten", "translate", "fix"].includes(action)

// These need something from the student before AI can be asked
export const needsInput = (view: AiRequest["view"]) => ["ask", "write", "translate", "threads"].includes(view)

export const startBody = (action: AiAction, target: AiTarget | null): StartThread => ({
    action, selected: target?.selected, focus: target?.focus, nearby: target?.nearby, block_ids: target?.blockIds,
})
