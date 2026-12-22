import { useState } from "react"
import type { NodeViewProps } from "@tiptap/react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { toast } from "sonner"

import FlashcardAnswer from "@/components/FlashcardAnswer"
import Markdown from "@/components/Markdown"
import { Button } from "@/components/ui/button"
import { useStudyItem } from "@/hooks/use-study-item"
import { getErrorMessage } from "@/lib/errors"
import FlashcardService from "@/services/flashcardService"
import type { Flashcard, FlashcardReviewResult } from "@/types/type.ts"
import { readCardIds } from "./nodes"
import StudyBlock from "./StudyBlock"
import { isDue } from "./study"

const loadCards = async (ids: string): Promise<Flashcard[] | null> => {
    const { cards } = await FlashcardService.set(ids.split(","))
    return cards.length ? cards : null
}

function Cards({ cards }: { cards: Flashcard[] }) {
    const [index, setIndex] = useState(0)
    const [shown, setShown] = useState(false)
    const [rating, setRating] = useState(false)
    // Review dates changed here since the cards were loaded
    const [dueDays, setDueDays] = useState<Record<string, string>>({})
    const card = cards[index]
    const dueDay = dueDays[card.card_id] ?? card.due_day

    const go = (to: number) => {
        setIndex(to)
        setShown(false)
    }

    const rate = async (result: FlashcardReviewResult) => {
        if (rating) return
        try {
            setRating(true)
            const { due_day } = await FlashcardService.review(card.card_id, result)
            setDueDays((days) => ({ ...days, [card.card_id]: due_day }))
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't save that rating. Please try again."))
        } finally {
            setRating(false)
        }
    }

    return (
        <>
            <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
                <p aria-live="polite">Card {index + 1} of {cards.length}</p>
                <div className="flex gap-1">
                    <Button type="button" size="icon" variant="ghost" className="size-8" aria-label="Previous card" disabled={index === 0 || rating} onClick={() => go(index - 1)}><ChevronLeft className="size-4" /></Button>
                    <Button type="button" size="icon" variant="ghost" className="size-8" aria-label="Next card" disabled={index === cards.length - 1 || rating} onClick={() => go(index + 1)}><ChevronRight className="size-4" /></Button>
                </div>
            </div>
            <Markdown className="font-medium">{card.question}</Markdown>
            {!shown ? <Button type="button" size="sm" onClick={() => setShown(true)}>Show answer</Button> : (
                <>
                    <FlashcardAnswer card={card} />
                    {/* Only when due: every "Know" pushes the next review further away, so rating early would skip reviews */}
                    {isDue(dueDay) ? (
                        <div className="grid grid-cols-2 gap-3">
                            <Button type="button" variant="outline" disabled={rating} onClick={() => void rate("again")}>Again</Button>
                            <Button type="button" disabled={rating} onClick={() => void rate("know")}>Know</Button>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">Next review: {new Date(`${dueDay}T00:00`).toLocaleDateString([], { dateStyle: "medium" })}</p>
                    )}
                </>
            )}
        </>
    )
}

export default function FlashcardsBlockView({ node, editor, deleteNode }: NodeViewProps) {
    const ids = readCardIds(node.attrs.cardIds)
    const key = ids.join(",")
    const { status, data: cards, reload } = useStudyItem(key, loadCards)
    return (
        <StudyBlock editor={editor} blockId={String(node.attrs.id)} status={status} onRetry={reload} onRemove={deleteNode} noun="flashcards"
            another={async () => ({ cardIds: (await FlashcardService.another(ids)).cards.map((c) => c.card_id) })}>
            {cards ? <Cards key={key} cards={cards} /> : null}
        </StudyBlock>
    )
}
