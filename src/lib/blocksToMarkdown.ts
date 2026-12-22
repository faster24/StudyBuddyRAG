// Notebook blocks to Markdown, for the AI to read. No "@/" imports, so tests can run it in plain Node.
import { getSchema, type Extensions, type JSONContent } from "@tiptap/core"
import { MarkdownManager } from "@tiptap/markdown"

import { markdownToBlocks } from "./markdownToBlocks.ts"

export const blocksToMarkdown = (blocks: JSONContent[], extensions: Extensions): string =>
    new MarkdownManager({ extensions }).serialize({ type: "doc", content: blocks })
        // Escaped brackets would come back as a formula, because \[...\] is also how models write math
        .replace(/\\([[\]])/g, "$1").trim()

/** Whether these blocks come back from Markdown with nothing lost, so AI may replace them. */
export function canRewrite(blocks: JSONContent[], extensions: Extensions): boolean {
    try {
        const schema = getSchema(extensions)
        const outline = (content: JSONContent[]) => {
            const parts: unknown[] = []
            schema.nodeFromJSON({ type: "doc", content }).descendants((node) => {
                if (!node.isText) parts.push([node.type.name, { ...node.attrs, id: null }, node.isTextblock ? node.textContent.trim() : ""])
            })
            return JSON.stringify(parts)
        }
        return outline(blocks) === outline(markdownToBlocks(blocksToMarkdown(blocks, extensions), extensions))
    } catch {
        return false
    }
}
