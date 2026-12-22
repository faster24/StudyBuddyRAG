// What a page can contain. No React and no "@/" imports, so tests/markdownToBlocks.test.ts can run it in plain Node.
import { InputRule, mergeAttributes, Node } from "@tiptap/core"
import { TaskItem, TaskList } from "@tiptap/extension-list"
import { TableKit } from "@tiptap/extension-table"
import StarterKit from "@tiptap/starter-kit"

export const HTTP_URL = /^https?:\/\//i

// No backticks inside, so "$10 for `$x`" isn't a formula that ends in the code
const INLINE_MATH = /^\$([^\s$`](?:[^$\n`]*[^\s$`])?)\$(?!\d)/
const BLOCK_MATH = /^\$\$\s*([\s\S]+?)\s*\$\$(?:\n|$)/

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
        addInputRules() {
            // $x^2$ becomes a formula. No space just inside the signs, so "$5 and $10" stays text
            return inline ? [new InputRule({
                find: /\$([^\s$](?:[^$\n]*[^\s$])?)\$$/,
                handler: ({ state, range, match }) => {
                    state.tr.replaceWith(range.from, range.to, this.type.create({ latex: match[1] }))
                },
            })] : []
        },
        markdownTokenName: name,
        markdownTokenizer: {
            name,
            level: inline ? "inline" : "block",
            start: (text: string) => text.indexOf(inline ? "$" : "$$"),
            tokenize: (text: string) => {
                const match = (inline ? INLINE_MATH : BLOCK_MATH).exec(text)
                return match ? { type: name, raw: match[0], latex: match[1] } : undefined
            },
        },
        parseMarkdown: (token) => ({ type: name, attrs: { latex: token.latex as string } }),
        renderMarkdown: (node) => (inline ? `$${node.attrs?.latex}$` : `$$\n${node.attrs?.latex}\n$$`),
    })

export const inlineMath = mathNode("inlineMath", true)
export const blockMath = mathNode("blockMath", false)

export type NoteSource = { label: string; doc_id: string | null; page: number | null; chunk_index: number | null }

/** Only well-formed sources: this can come from pasted HTML. */
export function readSources(value: unknown): NoteSource[] {
    if (!Array.isArray(value)) return []
    return value.filter((s) => s && typeof s === "object" && typeof s.label === "string").map((s) => ({
        label: s.label,
        doc_id: typeof s.doc_id === "string" ? s.doc_id : null,
        page: typeof s.page === "number" ? s.page : null,
        chunk_index: typeof s.chunk_index === "number" ? s.chunk_index : null,
    }))
}

const parseSources = (json: string | null): NoteSource[] => {
    try {
        return readSources(JSON.parse(json ?? "[]"))
    } catch {
        return []
    }
}

// Where inserted text came from. A block of its own, because links in a page can only be http(s) and these stay in the app
export const sourceNote = Node.create({
    name: "sourceNote",
    group: "block",
    atom: true,
    addAttributes: () => ({
        sources: {
            default: [],
            parseHTML: (element: HTMLElement) => parseSources(element.getAttribute("data-sources")),
            renderHTML: (attributes: Record<string, unknown>) => ({ "data-sources": JSON.stringify(attributes.sources) }),
        },
    }),
    parseHTML: () => [{ tag: 'div[data-type="sourceNote"]' }],
    renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-type": "sourceNote" })],
    renderText: ({ node }) => `Source: ${readSources(node.attrs.sources).map((s) => s.label).join("; ") || "saved chat answer"}`,
})

// No image node: pasted images are dropped, because loading a remote image can leak data
export const textExtensions = [
    StarterKit.configure({
        link: {
            openOnClick: false,
            defaultProtocol: "https",
            isAllowedUri: (url, { defaultValidate }) => HTTP_URL.test(url) && Boolean(defaultValidate(url)),
            HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
        },
    }),
    TaskList,
    TaskItem.configure({ nested: true }),
    TableKit,
]
