// Obsidian notes to notebook pages and back, without losing anything. The Obsidian plugin runs this too, so no React
// and no "@/" imports.
import { getSchema, type Extensions, type JSONContent, type MarkdownToken } from "@tiptap/core"
import { MarkdownManager } from "@tiptap/markdown"

import {
    blockMath, diagram, flashcardsBlock, inlineMath, quizBlock, readCardIds, readSources, sourceNote, textExtensions,
} from "../components/notebook/nodes.ts"
import { markdownToBlocks } from "./markdownToBlocks.ts"

// Blocks with no Markdown of their own are written as a ```studybuddy block holding JSON. Only for notes: page AI relies
// on them having no Markdown form
const asNoteBlock = (key: string, attr: string, read: (value: unknown) => unknown) => {
    const fence = new RegExp("^```studybuddy[ \\t]*\\n(\\{\"" + key + "\":.*\\})\\n```[ \\t]*(?:\\n|$)")
    return (name: string) => ({
        markdownTokenName: name,
        markdownTokenizer: {
            name,
            level: "block" as const,
            start: (text: string) => text.indexOf("```studybuddy"),
            tokenize: (text: string) => {
                const match = fence.exec(text)
                if (!match) return undefined
                try {
                    return { type: name, raw: match[0], value: read((JSON.parse(match[1]) as Record<string, unknown>)[key]) }
                } catch {
                    return undefined
                }
            },
        },
        parseMarkdown: (token: MarkdownToken) => ({ type: name, attrs: { [attr]: token.value } }),
        renderMarkdown: (node: JSONContent) => "```studybuddy\n" + JSON.stringify({ [key]: node.attrs?.[attr] }) + "\n```",
    })
}

export const noteExtensions: Extensions = [
    ...textExtensions, inlineMath, blockMath, diagram,
    quizBlock.extend(asNoteBlock("quiz", "quizId", (v) => (typeof v === "string" ? v : ""))("quizBlock")),
    flashcardsBlock.extend(asNoteBlock("cards", "cardIds", readCardIds)("flashcardsBlock")),
    sourceNote.extend(asNoteBlock("sources", "sources", readSources)("sourceNote")),
]

const schema = getSchema(noteExtensions)

/** Obsidian's properties at the top of a note, and the rest. Joined, they are exactly the original text. */
export function splitProperties(text: string): { properties: string; body: string } {
    const match = /^---[ \t]*\r?\n(?:[\s\S]*?\r?\n)?---[ \t]*(?:\r?\n|$)/.exec(text)
    return match ? { properties: match[0], body: text.slice(match[0].length) } : { properties: "", body: text }
}

const isEmpty = (node?: JSONContent) => node?.type === "paragraph" && !node.content?.length

// The editor keeps an empty line at the end of a page; it isn't part of the note
function trimmed(blocks: JSONContent[]): JSONContent[] {
    let end = blocks.length
    while (end > 0 && isEmpty(blocks[end - 1])) end--
    return blocks.slice(0, end)
}

const strip = (node: JSONContent): unknown => [node.type, node.text ?? "", { ...node.attrs, id: null },
    (node.marks ?? []).map((m) => [m.type, (m.attrs?.href as string | undefined) ?? ""]), (node.content ?? []).map(strip)]

// What the blocks say, without their ids. Blank lines and spacing don't count: Obsidian shows them alike. Line breaks inside a paragraph do count
const meaning = (blocks: JSONContent[]): string => {
    const tidy = (node: JSONContent): JSONContent[] => {
        if (isEmpty(node) || (node.type === "text" && !node.text?.trim())) return []
        if (node.type === "text") return [{ ...node, text: node.text?.replace(/\s+/g, " ").trim() }]
        if (node.type === "codeBlock") return [node]
        return [{ ...node, ...(node.content && { content: node.content.flatMap(tidy) }) }]
    }
    return JSON.stringify(blocks.map((b) => schema.nodeFromJSON(b).toJSON() as JSONContent).flatMap(tidy).map(strip))
}

const writer = new MarkdownManager({ extensions: noteExtensions })
const serialize = (blocks: JSONContent[]): string =>
    writer.serialize({ type: "doc", content: blocks })

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" }
const decode = (text: string) => text.replace(/&(?:amp|lt|gt|quot|#39);/g, (e) => ENTITIES[e])
const unescape = (text: string) => text.replace(/\\([!-/:-@[-`{-~])/g, "$1")
const bareLinks = (text: string) => text.replace(/\[(https?:\/\/[^\]\s]+)\]\(\1\)/g, "$1")

const FENCE = /^( *)(`{3,}|~{3,})(.*)$/

// Splits into code blocks, whose text must stay exact, and everything else
function segments(text: string): { code: boolean; text: string }[] {
    const out: { code: boolean; lines: string[] }[] = [{ code: false, lines: [] }]
    let open: string | null = null
    for (const line of text.split("\n")) {
        const fence = FENCE.exec(line)
        if (open === null && fence) {
            open = fence[2]
            out.push({ code: true, lines: [line] })
        } else {
            out[out.length - 1].lines.push(line)
            if (open !== null && fence && fence[2].startsWith(open) && !fence[3].trim()) {
                open = null
                out.push({ code: false, lines: [] })
            }
        }
    }
    return out.map((s) => ({ code: s.code, text: s.lines.join("\n") }))
}

// The same for two texts that differ only in ways Obsidian shows alike: bullets, spacing, table padding, escapes
function canonical(text: string): string {
    return segments(text.replace(/\r\n?/g, "\n")).map((part) => {
        if (part.code) {
            const lines = part.text.split("\n")
            const indent = /^ */.exec(lines[0])![0].length
            return lines.map((l) => l.slice(Math.min(indent, /^ */.exec(l)![0].length)).replace(/^(~{3,}|`{3,})[ \t]*(.*?)\s*$/, "```$2")).join("\n")
        }
        return part.text
            .replace(/^(?![ \t]*(?:[-*+>|#]|\d+[.)]))(.*\S.*)\n=+[ \t]*$/gm, "# $1")
            .replace(/^(?![ \t]*(?:[-*+>|#]|\d+[.)]))(.*\S.*)\n-{2,}[ \t]*$/gm, "## $1")
            .split("\n").map((line) => {
                if (/^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/.test(line) && line.includes("|")) {
                    line = line.replace(/-+/g, "-").replace(/\s/g, "")
                } else if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
                    line = "---"
                }
                line = line.replace(/^(\s*(?:>\s?)*\s*)[*+-](\s|$)/, "$1-$2").replace(/^(\s*(?:>\s?)*\s*)\d+[.)](\s)/, "$11.$2")
                    .replace(/^(\s*#{1,6}\s.*?)\s+#+\s*$/, "$1")
                line = bareLinks(decode(unescape(line))).replace(/<(https?:\/\/[^>\s]+)>/g, "$1").replace(/_/g, "*")
                if (/^\s*\|/.test(line) || / \| /.test(line)) line = line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()).join("|")
                // A line right under a table is its last row, with the missing cells left out
                line = line.replace(/[|\s]+$/, "")
                return line.replace(/\s+/g, " ").trim()
            }).filter((line) => line && line !== ">" && line !== "\\").join("\n")
    }).filter(Boolean).join("\n")
}

const REASONS: [RegExp, string][] = [
    [/!\[[^\]]*\]\([^)]*\)/, "It has images."],
    [/\[\^[^\]\s]+\]/, "It has footnotes."],
    [/^\s*\[[^\]^][^\]]*\]:\s/m, "It has links that are defined elsewhere in the note."],
]

/** The page for a note. `lost` says why saving the page back would change the note; then the page must stay read-only. */
export function noteToPage(text: string): { content: JSONContent; properties: string; lost: string | null } {
    const { properties, body } = splitProperties(text)
    const blocks = markdownToBlocks(body, noteExtensions)
    let lost: string | null = null
    try {
        const back = render(blocks)
        if (canonical(back) !== canonical(body) || meaning(markdownToBlocks(back, noteExtensions)) !== meaning(blocks)) {
            lost = REASONS.find(([pattern]) => pattern.test(body))?.[1] ?? "It uses formatting the notebook can't keep."
        }
    } catch {
        lost = "It uses formatting the notebook can't keep."
    }
    const kept = trimmed(blocks)
    return { content: { type: "doc", content: kept.length ? kept : [{ type: "paragraph" }] }, properties, lost }
}

function render(blocks: JSONContent[]): string {
    const own = trimmed(blocks)
    if (!own.length) return ""
    const safe = serialize(own).trim()
    // Without needless escapes, but only where it still reads back as the same page
    const pretty = segments(safe).map((s) => (s.code ? s.text : bareLinks(decode(s.text.replace(/(?<=\w)\\_(?=\w)/g, "_").replace(/\\([[\]])/g, "$1"))))).join("\n")
    return meaning(markdownToBlocks(pretty, noteExtensions)) === meaning(own) ? pretty : safe
}

/** The note for a page, with the properties it had. */
export const pageToNote = (content: JSONContent, properties = ""): string => {
    const body = render(content.content ?? [])
    return properties + (body ? `${body}\n` : "")
}
