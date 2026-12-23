// Markdown to notebook blocks. No "@/" imports, so tests/markdownToBlocks.test.ts can run it in plain Node.
import { getSchema, type Extensions, type JSONContent } from "@tiptap/core"
import { MarkdownManager } from "@tiptap/markdown"
import { Marked } from "marked"

import { HTTP_URL } from "../components/notebook/nodes.ts"
import { normalizeMathDelimiters } from "./markdownMath.ts"

export const textToParagraphs = (text: string): JSONContent[] => {
    const parts = text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)
    return parts.length ? parts.map((part) => ({ type: "paragraph", content: [{ type: "text", text: part }] })) : [{ type: "paragraph" }]
}

// The converter keeps unsafe links, and combines code with other marks, which the editor's rules forbid
function clean(node: JSONContent): JSONContent {
    let marks = node.marks?.filter((mark) => mark.type !== "link" || HTTP_URL.test(String(mark.attrs?.href ?? "")))
    if (marks?.some((mark) => mark.type === "code")) marks = marks.filter((mark) => mark.type === "code")
    return { ...node, ...(marks && { marks }), ...(node.content && { content: node.content.map(clean) }) }
}

// Building a converter takes longer than using it, and an Obsidian sync converts hundreds of notes
const converters = new WeakMap<Extensions, { schema: ReturnType<typeof getSchema>; manager: MarkdownManager }>()

function converterFor(extensions: Extensions) {
    let converter = converters.get(extensions)
    if (!converter) {
        // Raw HTML stays visible text, as it does in chat
        const marked = new Marked({ tokenizer: { html: () => undefined, tag: () => undefined } })
        converter = { schema: getSchema(extensions), manager: new MarkdownManager({ marked: marked as never, extensions }) }
        converters.set(extensions, converter)
    }
    return converter
}

/** Blocks the editor is sure to accept; plain paragraphs if the Markdown can't be converted. */
export function markdownToBlocks(markdown: string, extensions: Extensions): JSONContent[] {
    try {
        const { schema, manager } = converterFor(extensions)
        const blocks: JSONContent[] = []
        let loose: JSONContent | null = null
        for (const node of clean(manager.parse(normalizeMathDelimiters(markdown))).content ?? []) {
            if (!schema.nodes[node.type ?? ""]?.isInline) {
                loose = null
                blocks.push(node)
            } else if (loose) {
                loose.content?.push(node)
            } else {
                loose = { type: "paragraph", content: [node] }
                blocks.push(loose)
            }
        }
        if (!blocks.length) return [{ type: "paragraph" }]
        schema.nodeFromJSON({ type: "doc", content: blocks }).check()
        return blocks
    } catch {
        return textToParagraphs(markdown)
    }
}
