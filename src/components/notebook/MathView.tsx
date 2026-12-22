import { useEffect, useRef, useState } from "react"
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react"
import katex from "katex"
import "katex/dist/katex.min.css"

// A formula: shown rendered, edited as LaTeX in a small box
export default function MathView({ node, editor, getPos, updateAttributes, deleteNode }: NodeViewProps) {
    const block = node.type.name === "blockMath"
    const latex = node.attrs.latex as string
    // A formula just inserted opens for typing; an empty one already on the page must not grab the cursor
    const [draft, setDraft] = useState<string | null>(() => (latex === "" && editor.isFocused ? "" : null))
    const output = useRef<HTMLSpanElement>(null)
    const editing = draft !== null
    // Moving focus back to the page also blurs the box, which must not finish it a second time
    const finished = useRef(false)

    useEffect(() => {
        if (output.current && latex) {
            katex.render(latex, output.current, { displayMode: block, throwOnError: false, trust: false })
        }
    }, [latex, block, editing])

    const finish = (value: string | null, refocus: boolean) => {
        if (finished.current) return
        finished.current = true
        setDraft(null)
        const next = (value ?? latex).trim()
        const pos = getPos()
        if (!next) deleteNode()
        else if (next !== latex) updateAttributes({ latex: next })
        if (refocus && pos !== undefined) {
            editor.commands.setTextSelection(next ? pos + node.nodeSize : pos)
            // Not commands.focus(): it waits a frame, and keys pressed before then would be lost
            editor.view.focus()
        }
    }

    return (
        <NodeViewWrapper as={block ? "div" : "span"} className={block ? "my-3 text-center" : "inline-block"}>
            {editing ? (
                <input
                    autoFocus
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onBlur={() => finish(draft, false)}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === "Escape") {
                            event.preventDefault()
                            finish(event.key === "Enter" ? draft : null, true)
                        }
                    }}
                    aria-label="Formula in LaTeX"
                    placeholder="LaTeX, e.g. \frac{a}{b}"
                    className={`rounded-md border border-input bg-background px-2 py-1 font-mono text-sm ${block ? "w-full" : "w-56"}`}
                />
            ) : (
                <button
                    type="button"
                    disabled={!editor.isEditable}
                    onClick={() => {
                        finished.current = false
                        setDraft(latex)
                    }}
                    aria-label={`Edit formula ${latex}`}
                    className="max-w-full overflow-x-auto overflow-y-hidden rounded px-1 hover:bg-accent disabled:hover:bg-transparent"
                >
                    {latex ? <span ref={output} /> : <span className="text-sm text-muted-foreground">Empty formula</span>}
                </button>
            )}
        </NodeViewWrapper>
    )
}
