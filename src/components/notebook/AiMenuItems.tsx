import type { Editor } from "@tiptap/core"
import { FoldVertical, HelpCircle, Languages, Layers3, Lightbulb, ListChecks, ListTodo, MessageCircleQuestion, MessagesSquare, PenLine, Workflow } from "lucide-react"

import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import type { AiAction } from "@/types/type.ts"
import { aiTarget, MAX_SELECTED } from "./aiTarget"
import { actionLabels, askAi, changesText } from "./askAi"
import { extensions } from "./extensions"
import { makeStudyFrom } from "./study"

const actions: { action: AiAction; icon: typeof PenLine }[] = [
    { action: "explain", icon: Lightbulb },
    { action: "example", icon: HelpCircle },
    { action: "quiz", icon: ListTodo },
    { action: "ask", icon: MessageCircleQuestion },
    { action: "rewrite", icon: PenLine },
    { action: "shorten", icon: FoldVertical },
    { action: "translate", icon: Languages },
    { action: "diagram", icon: Workflow },
]

/** AI actions for the selection, or for the block at `getPos`. Rendered only while a menu is open. */
export default function AiMenuItems({ editor, getPos }: { editor: Editor; getPos?: () => number }) {
    const target = aiTarget(editor.state, extensions, getPos?.())
    const usable = target !== null && !target.tooLong
    const reason = !target ? "Put the cursor in some text, or select it, first."
        : target.tooLong ? `This is too long for AI. Choose under ${MAX_SELECTED.toLocaleString()} characters.`
            : !target.rewritable ? "AI can't change this without losing part of it, such as a source line." : null
    return (
        <>
            {actions.map(({ action, icon: Icon }) => (
                <DropdownMenuItem key={action} disabled={!usable || (changesText(action) && !target.rewritable)} onSelect={() => askAi(editor, { view: action, target })}>
                    <Icon className="size-4" /> {actionLabels[action]}
                </DropdownMenuItem>
            ))}
            <DropdownMenuItem disabled={!usable} onSelect={() => target && makeStudyFrom(editor, "quiz", target)}><ListChecks className="size-4" /> Make a quiz</DropdownMenuItem>
            <DropdownMenuItem disabled={!usable} onSelect={() => target && makeStudyFrom(editor, "flashcards", target)}><Layers3 className="size-4" /> Make flashcards</DropdownMenuItem>
            {reason ? <p className="max-w-56 px-2 py-1.5 text-xs text-muted-foreground">{reason}</p> : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => askAi(editor, { view: "threads", target: null })}><MessagesSquare className="size-4" /> Conversations</DropdownMenuItem>
        </>
    )
}
