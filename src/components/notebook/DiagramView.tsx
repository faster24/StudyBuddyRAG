import { useState } from "react"
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react"
import { Pencil, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { aiTarget } from "./aiTarget"
import { askAi } from "./askAi"
import Diagram from "./Diagram"

const EXAMPLE = 'flowchart TD\n  A["Glucose"] --> B["ATP"]'

// A diagram: shown as a picture, edited as Mermaid text with the picture below
export default function DiagramView({ node, editor, getPos, updateAttributes, deleteNode }: NodeViewProps) {
    const code = node.attrs.code as string
    // One just inserted opens for typing; an empty one already on the page must not grab the cursor
    const [draft, setDraft] = useState<string | null>(() => (code === "" && editor.isFocused ? "" : null))
    const [showText, setShowText] = useState(false)
    const editing = draft !== null

    const done = () => {
        const pos = getPos()
        setDraft(null)
        if (!code.trim()) deleteNode()
        if (pos !== undefined) editor.commands.setTextSelection(code.trim() ? pos + node.nodeSize : pos)
        // Not commands.focus(): it waits a frame, and keys pressed before then would be lost
        editor.view.focus()
    }

    const fixWithAi = (error: string) => {
        const pos = getPos()
        const target = pos === undefined ? null : aiTarget(editor.state, editor.options.extensions ?? [], pos)
        if (target) askAi(editor, { view: "fix", target: { ...target, nearby: error.slice(0, 500) } })
    }
    // AI returns whole top-level blocks, so inside a list it would be handed the list instead
    const pos = getPos()
    const canFix = editor.isEditable && pos !== undefined && editor.state.doc.resolve(pos).depth === 0

    return (
        <NodeViewWrapper data-study className="space-y-2 whitespace-normal rounded-lg border p-3">
            {editing ? (
                <>
                    <Textarea autoFocus rows={6} value={draft} aria-label="Diagram as Mermaid text" placeholder={EXAMPLE} spellCheck={false} className="font-mono text-sm"
                        onChange={(event) => {
                            setDraft(event.target.value)
                            // Straight into the page, so nothing typed is lost by leaving without Done
                            updateAttributes({ code: event.target.value })
                        }}
                        onKeyDown={(event) => {
                            if (event.key !== "Escape") return
                            event.preventDefault()
                            done()
                        }} />
                    <p className="text-xs text-muted-foreground">Written in Mermaid. To have AI draw one, select some text and choose Make a diagram.</p>
                </>
            ) : null}
            {code.trim() ? <Diagram code={code} fix={editing || !canFix ? undefined : (error) => (
                <Button type="button" size="sm" onClick={() => fixWithAi(error)}><Sparkles className="size-4" /> Fix with AI</Button>
            )} /> : editing ? null : <p className="text-sm text-muted-foreground">Empty diagram</p>}
            {showText && !editing ? <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">{code}</pre> : null}
            <div className="flex flex-wrap gap-2">
                {editing ? <Button type="button" size="sm" onClick={done}>Done</Button> : (
                    <>
                        {editor.isEditable ? <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(code)}><Pencil className="size-4" /> Edit diagram</Button> : null}
                        {code.trim() ? <Button type="button" size="sm" variant="ghost" aria-expanded={showText} onClick={() => setShowText((on) => !on)}>{showText ? "Hide text" : "Show text"}</Button> : null}
                    </>
                )}
            </div>
        </NodeViewWrapper>
    )
}
