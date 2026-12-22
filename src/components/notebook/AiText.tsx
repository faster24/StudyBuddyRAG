import Markdown from "@/components/Markdown"
import Diagram from "./Diagram"

const DIAGRAMS = /^`{3}mermaid[ \t]*\n([\s\S]*?)\n?`{3}[ \t]*$/m

/** AI text with its diagrams drawn, so they can be judged before going into the page. */
export default function AiText({ children }: { children: string }) {
    // Splitting on a pattern with one group puts the diagrams at the odd places
    return children.split(DIAGRAMS).map((part, i) => (
        i % 2 ? <Diagram key={i} code={part} /> : part.trim() ? <Markdown key={i}>{part}</Markdown> : null
    ))
}
