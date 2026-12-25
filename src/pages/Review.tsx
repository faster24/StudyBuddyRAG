import { useCallback, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { Check, CheckCircle2, RotateCcw } from "lucide-react"

import AllCards from "@/components/flashcards/AllCards"
import DeckSelect from "@/components/flashcards/DeckSelect"
import FlashcardAnswer from "@/components/FlashcardAnswer"
import Markdown from "@/components/Markdown"
import IndexCard from "@/components/IndexCard"
import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useDecks } from "@/hooks/use-decks"
import { getErrorMessage } from "@/lib/errors"
import FlashcardService from "@/services/flashcardService"
import type { Flashcard, FlashcardReviewResult } from "@/types/type.ts"

function DueCards() {
    const { decks } = useDecks()
    const [deckId, setDeckId] = useState("")
    const [queue, setQueue] = useState<Flashcard[] | null>(null)
    const [dueTotal, setDueTotal] = useState(0)
    const [reviewed, setReviewed] = useState(0)
    const [revealed, setRevealed] = useState(false)
    const [isRating, setIsRating] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const latest = useRef(0)

    const load = useCallback(async () => {
        try {
            setError(null)
            const mine = ++latest.current
            const data = await FlashcardService.due(50, deckId)
            // Another deck was picked meanwhile
            if (mine !== latest.current) return
            setQueue(data.cards)
            setDueTotal(data.due_total)
        } catch (err) {
            setError(getErrorMessage(err, "We couldn't load your review queue."))
            setQueue([])
        }
    }, [deckId])

    useEffect(() => {
        void load()
    }, [load])

    const chooseDeck = (id: string) => {
        setQueue(null)
        setRevealed(false)
        // The progress bar counts one deck at a time
        setReviewed(0)
        setDeckId(id)
    }

    const card = queue?.[0]
    const deckName = decks?.find((d) => d.id === card?.deck_id)?.name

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
        <div className="space-y-6">
            <div className="space-y-2">
                <label htmlFor="due-deck" className="text-sm font-medium">Deck</label>
                <DeckSelect id="due-deck" decks={decks} value={deckId} onChange={chooseDeck} all="All decks" count="due" disabled={isRating} />
            </div>

            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Flashcards unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{error}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            ) : null}

            {queue === null ? (
                <Skeleton className="h-64 w-full" />
            ) : card ? (
                <div className="space-y-5">
                    <div className="space-y-2">
                        <p className="flex justify-between gap-4 text-sm font-medium" aria-live="polite">
                            <span>{dueTotal} {dueTotal === 1 ? "card" : "cards"} left</span>
                            <span className="text-muted-foreground">{reviewed} reviewed</span>
                        </p>
                        <Progress label="Cards reviewed" value={reviewed} max={reviewed + dueTotal} />
                    </div>
                    {/* A new key for each side, so showing the answer turns the card over */}
                    <div key={`${card.card_id}-${revealed}`} className={revealed ? "animate-flip" : undefined}>
                        <IndexCard
                            under={dueTotal - 1}
                            top={<span>{card.concept_tags[0] ?? deckName ?? "Flashcard"}</span>}
                            question={<Markdown className="space-y-0">{card.question}</Markdown>}
                        >
                            {revealed ? (
                                <>
                                    <FlashcardAnswer card={card} />
                                    <div className="grid grid-cols-2 gap-3">
                                        <Button type="button" variant="secondary" size="lg" className="h-14" disabled={isRating} onClick={() => void rate("again")}>
                                            <RotateCcw aria-hidden="true" />
                                            Again
                                        </Button>
                                        <Button type="button" size="lg" className="h-14" disabled={isRating} onClick={() => void rate("know")}>
                                            {isRating ? <Spinner className="h-4 w-4" /> : <Check aria-hidden="true" />}
                                            Know
                                        </Button>
                                    </div>
                                </>
                            ) : (
                                <Button type="button" size="lg" className="h-14 w-full" onClick={() => setRevealed(true)} autoFocus>
                                    Reveal answer
                                </Button>
                            )}
                        </IndexCard>
                    </div>
                </div>
            ) : !error ? (
                <Card>
                    <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
                        <CheckCircle2 className="size-10 text-success" aria-hidden="true" />
                        <h2 className="text-lg font-semibold">
                            {reviewed > 0 ? `Done for today: ${reviewed} reviewed` : deckId ? "Nothing due in this deck" : "Nothing due right now"}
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
        </div>
    )
}

export default function Review() {
    return (
        <main className="mx-auto w-full max-w-3xl space-y-6">
            <PageHeader
                title="Flashcards"
                description="Cards come back just before you'd forget them. Know pushes a card further out; Again brings it back tomorrow."
                actions={
                    <Button asChild>
                        <Link to="/flashcards">New flashcards</Link>
                    </Button>
                }
            />
            <Tabs defaultValue="due" className="space-y-6">
                <TabsList>
                    <TabsTrigger value="due">Due today</TabsTrigger>
                    <TabsTrigger value="all">All cards</TabsTrigger>
                </TabsList>
                <TabsContent value="due"><DueCards /></TabsContent>
                <TabsContent value="all"><AllCards /></TabsContent>
            </Tabs>
        </main>
    )
}
