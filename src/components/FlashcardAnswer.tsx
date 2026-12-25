import Markdown from "@/components/Markdown"
import SourceLink from "@/components/SourceLink"
import type { Flashcard } from "@/types/type.ts"

/** A card's answer, reasoning and sources, as shown once it's revealed. */
export default function FlashcardAnswer({ card }: { card: Pick<Flashcard, "answer" | "explanation" | "citations" | "edited"> }) {
    return (
        <section className="space-y-4">
            <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Answer</p>
                <Markdown className="text-base font-medium">{card.answer}</Markdown>
            </div>
            {card.explanation ? (
                <div className="space-y-1">
                    <p className="text-sm text-muted-foreground">Why</p>
                    <Markdown className="text-base">{card.explanation}</Markdown>
                </div>
            ) : null}
            {card.citations.some((c) => c.doc_id) ? (
                <ul className="space-y-0.5 text-xs text-muted-foreground">
                    {card.citations.filter((c) => c.doc_id).map((c, i) => (
                        <li key={`${c.chunk_id}-${i}`}><SourceLink source={c} /></li>
                    ))}
                </ul>
            ) : null}
            {card.edited ? <p className="text-xs text-muted-foreground">Edited by you</p> : null}
        </section>
    )
}
