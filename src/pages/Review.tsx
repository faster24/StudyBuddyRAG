import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { CheckCircle2, Repeat } from "lucide-react"

import Markdown from "@/components/Markdown"
import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { getErrorMessage } from "@/lib/errors"
import FlashcardService from "@/services/flashcardService"
import type { Flashcard, FlashcardReviewResult } from "@/types/type.ts"
import SourceLink from "@/components/SourceLink"

export default function Review() {
    const [queue, setQueue] = useState<Flashcard[] | null>(null)
    const [dueTotal, setDueTotal] = useState(0)
    const [reviewed, setReviewed] = useState(0)
    const [revealed, setRevealed] = useState(false)
    const [isRating, setIsRating] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const load = useCallback(async () => {
        try {
            setError(null)
            const data = await FlashcardService.due()
            setQueue(data.cards)
            setDueTotal(data.due_total)
        } catch (err) {
            setError(getErrorMessage(err, "We couldn't load your review queue."))
            setQueue([])
        }
    }, [])

    useEffect(() => {
        void load()
    }, [load])

    const card = queue?.[0]

    const rate = async (result: FlashcardReviewResult) => {
        if (!card || isRating) {
            return
        }
        try {
            setIsRating(true)
            await FlashcardService.review(card.card_id, result)
            setReviewed((n) => n + 1)
            setDueTotal((n) => Math.max(0, n - 1))
            setRevealed(false)
            const rest = queue!.slice(1)
            // The first page ran out but more are due: fetch the next page
            if (rest.length === 0 && dueTotal > 1) {
                await load()
            } else {
                setQueue(rest)
            }
        } catch (err) {
            setError(getErrorMessage(err, "Couldn't save that rating. Please try again."))
        } finally {
            setIsRating(false)
        }
    }

    return (
        <main className="mx-auto w-full max-w-3xl space-y-6">
            <PageHeader
                icon={Repeat}
                title="Review"
                description="Cards come back just before you'd forget them. Know pushes a card further out; Again brings it back tomorrow."
            />

            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Review unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{error}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            ) : null}

            {queue === null ? (
                <Skeleton className="h-64 w-full rounded-2xl" />
            ) : card ? (
                <Card>
                    <CardContent className="space-y-5 p-6">
                        <p className="text-sm text-muted-foreground" aria-live="polite">
                            {dueTotal} {dueTotal === 1 ? "card" : "cards"} due{reviewed > 0 ? ` · ${reviewed} reviewed this session` : ""}
                        </p>
                        <div className="rounded-xl border border-border/70 bg-card/90 p-4">
                            <Markdown className="text-base font-medium md:text-lg">{card.question}</Markdown>
                        </div>

                        {revealed ? (
                            <>
                                <section className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
                                    <div className="space-y-1">
                                        <p className="text-xs font-semibold uppercase tracking-wide text-primary">Answer</p>
                                        <Markdown className="text-sm font-medium">{card.answer}</Markdown>
                                    </div>
                                    {card.explanation ? (
                                        <div className="space-y-1">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Why</p>
                                            <Markdown className="text-sm text-muted-foreground">{card.explanation}</Markdown>
                                        </div>
                                    ) : null}
                                    {card.citations.some((c) => c.doc_id) ? (
                                        <ul className="space-y-0.5 text-xs text-muted-foreground">
                                            {card.citations.filter((c) => c.doc_id).map((c, i) => (
                                                <li key={`${c.chunk_id}-${i}`}><SourceLink source={c} /></li>
                                            ))}
                                        </ul>
                                    ) : null}
                                </section>
                                <div className="grid grid-cols-2 gap-3">
                                    <Button type="button" variant="outline" disabled={isRating} onClick={() => void rate("again")}>
                                        Again
                                    </Button>
                                    <Button type="button" disabled={isRating} onClick={() => void rate("know")}>
                                        {isRating ? <Spinner className="h-4 w-4" /> : null}
                                        Know
                                    </Button>
                                </div>
                            </>
                        ) : (
                            <Button type="button" className="w-full" onClick={() => setRevealed(true)} autoFocus>
                                Reveal answer
                            </Button>
                        )}
                    </CardContent>
                </Card>
            ) : !error ? (
                <Card>
                    <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
                        <CheckCircle2 className="size-10 text-primary" aria-hidden="true" />
                        <h2 className="text-lg font-semibold">
                            {reviewed > 0 ? `Done for today: ${reviewed} reviewed` : "Nothing due right now"}
                        </h2>
                        <p className="max-w-md text-sm text-muted-foreground">
                            Come back tomorrow for the next cards. Missed quiz questions and new flashcards are added here automatically.
                        </p>
                        <div className="flex flex-wrap justify-center gap-2">
                            <Button asChild variant="outline"><Link to="/flashcards">Make flashcards</Link></Button>
                            <Button asChild variant="outline"><Link to="/my-quizzes">Take a quiz</Link></Button>
                        </div>
                    </CardContent>
                </Card>
            ) : null}
        </main>
    )
}
