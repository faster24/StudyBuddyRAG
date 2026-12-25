import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Layers3 } from "lucide-react";

import CardForm from "@/components/flashcards/CardForm";
import DeckSelect from "@/components/flashcards/DeckSelect";
import IndexCard from "@/components/IndexCard";
import Markdown from "@/components/Markdown";
import PageHeader from "@/components/PageHeader";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDecks } from "@/hooks/use-decks";
import { getErrorMessage } from "@/lib/errors";
import AuthService from "@/services/authService";
import FlashcardService from "@/services/flashcardService";
import type { Flashcard as FlashcardItem } from "@/types/type.ts";
import UsageLeft from "@/components/UsageLeft"
import SourceLink from "@/components/SourceLink"

const initialFormState = {
    genre: "",
    topic: "",
    goal: "",
    mode: "adaptive",
};

export default function FlashcardPage() {
    const [userId, setUserId] = useState("");
    const [isUserLoading, setIsUserLoading] = useState(true);
    const [userLoadError, setUserLoadError] = useState<string | null>(null);

    const [genre, setGenre] = useState(initialFormState.genre);
    const [topic, setTopic] = useState(initialFormState.topic);
    const [goal, setGoal] = useState(initialFormState.goal);
    const [mode, setMode] = useState(initialFormState.mode);
    const { decks } = useDecks();
    const [deckId, setDeckId] = useState("");
    // A deck deleted in another tab falls back to General, which is what the picker then shows
    const chosenDeck = decks?.some((d) => d.id === deckId) ? deckId : "";

    const [cards, setCards] = useState<FlashcardItem[]>([]);
    const [revealedCardIds, setRevealedCardIds] = useState<Set<string>>(new Set());
    const [isGenerating, setIsGenerating] = useState(false);
    const [generateError, setGenerateError] = useState<string | null>(null);

    const loadCurrentUser = useCallback(async () => {
        try {
            setIsUserLoading(true);
            setUserLoadError(null);
            const user = await AuthService.getCurrentUser();
            setUserId(user.uid);
        } catch {
            setUserLoadError("We couldn't load your account. Refresh and try again.");
        } finally {
            setIsUserLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadCurrentUser();
    }, [loadCurrentUser]);

    const handleGenerate = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!genre.trim() || !userId || isUserLoading) {
            return;
        }

        try {
            setIsGenerating(true);
            setGenerateError(null);
            setCards([]);

            const trimmedTopic = topic.trim();
            const trimmedGoal = goal.trim();
            const trimmedMode = mode.trim();
            const response = await FlashcardService.generate({
                user_id: userId,
                genre: genre.trim(),
                ...(trimmedTopic ? { topic: trimmedTopic } : {}),
                ...(trimmedGoal ? { goal: trimmedGoal } : {}),
                ...(trimmedMode ? { mode: trimmedMode } : {}),
                ...(chosenDeck ? { deck_id: chosenDeck } : {}),
            });
            setCards(response.cards);
            setRevealedCardIds(new Set());
        } catch (error) {
            setCards([]);
            setRevealedCardIds(new Set());
            setGenerateError(getErrorMessage(error, "Flashcard generation failed. Please try again."));
        } finally {
            setIsGenerating(false);
        }
    };

    const toggleReveal = (cardId: string) => {
        setRevealedCardIds((current) => {
            const next = new Set(current);
            if (next.has(cardId)) {
                next.delete(cardId);
            } else {
                next.add(cardId);
            }
            return next;
        });
    };

    const isSubmitDisabled = isGenerating || isUserLoading || Boolean(userLoadError) || !genre.trim();

    return (
        <main className="w-full space-y-6">
            <PageHeader
                title="New Flashcards"
                description="Write your own cards, or generate them from your notes and the question bank."
            />

            {/* Both tabs stay mounted, so switching keeps what's typed */}
            <Tabs defaultValue="write" className="space-y-6">
                <TabsList>
                    <TabsTrigger value="write">Write my own</TabsTrigger>
                    <TabsTrigger value="generate">Generate with AI</TabsTrigger>
                </TabsList>
                <TabsContent value="write" forceMount className="data-[state=inactive]:hidden">
                    <Card className="max-w-3xl">
                        <CardContent className="pt-6"><CardForm /></CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="generate" forceMount className="space-y-6 data-[state=inactive]:hidden">

            <Card>
                <CardHeader>
                    <CardTitle>Generate flashcards</CardTitle>
                    <CardDescription>
                        Genre is required. Topic and goal are optional prompts for better results.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form className="space-y-4" onSubmit={handleGenerate}>
                        <section className="grid gap-4 md:grid-cols-2">
                            <label htmlFor="flashcard-genre" className="space-y-2 text-sm font-medium">
                                Genre
                                <Input
                                    id="flashcard-genre"
                                    value={genre}
                                    onChange={(event) => setGenre(event.target.value)}
                                    placeholder="e.g. Physics"
                                    required
                                    data-testid="flashcard-genre-input"
                                />
                            </label>
                            <label htmlFor="flashcard-mode" className="space-y-2 text-sm font-medium">
                                Mode
                                <select
                                    id="flashcard-mode"
                                    value={mode}
                                    onChange={(event) => setMode(event.target.value)}
                                    data-testid="flashcard-mode-input"
                                    className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                                >
                                    <option value="adaptive">Adaptive: mixed, easy to hard</option>
                                    <option value="quick">Quick: short recall</option>
                                    <option value="deep">Deep: why and how</option>
                                    <option value="exam">Exam: facts and common mistakes</option>
                                </select>
                            </label>
                        </section>

                        <section className="grid gap-4 md:grid-cols-2">
                            <label htmlFor="flashcard-topic" className="space-y-2 text-sm font-medium">
                                Topic (optional)
                                <Input
                                    id="flashcard-topic"
                                    value={topic}
                                    onChange={(event) => setTopic(event.target.value)}
                                    placeholder="e.g. Newtonian Mechanics"
                                    data-testid="flashcard-topic-input"
                                />
                            </label>
                            <label htmlFor="flashcard-goal" className="space-y-2 text-sm font-medium">
                                Goal (optional)
                                <Input
                                    id="flashcard-goal"
                                    value={goal}
                                    onChange={(event) => setGoal(event.target.value)}
                                    placeholder="e.g. Prepare for chapter test"
                                    data-testid="flashcard-goal-input"
                                />
                            </label>
                        </section>

                        <div className="space-y-2">
                            <label htmlFor="flashcard-deck" className="text-sm font-medium">Deck</label>
                            <DeckSelect id="flashcard-deck" decks={decks} value={chosenDeck} onChange={setDeckId} />
                        </div>

                        <Button type="submit" disabled={isSubmitDisabled} data-testid="flashcard-generate-btn">
                            {isGenerating ? <Spinner className="h-4 w-4" /> : <Layers3 className="h-4 w-4" />}
                            {isGenerating ? "Generating..." : "Generate Flashcards"}
                        </Button>
                        <UsageLeft task="flashcards" />
                    </form>
                </CardContent>
            </Card>

            {userLoadError ? (
                <Alert variant="destructive">
                    <AlertTitle>Account unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{userLoadError}</p>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                void loadCurrentUser();
                            }}
                            disabled={isUserLoading}
                        >
                            {isUserLoading ? "Retrying..." : "Retry"}
                        </Button>
                    </AlertDescription>
                </Alert>
            ) : null}

            {generateError ? (
                <Alert variant="destructive">
                    <AlertTitle>Generation failed</AlertTitle>
                    <AlertDescription>{generateError}</AlertDescription>
                </Alert>
            ) : null}

            <Card>
                <CardHeader>
                    <CardTitle>Generated cards</CardTitle>
                    <CardDescription>
                        {cards.length === 0 ? "No cards yet. Generate a set to start reviewing." : `${cards.length} cards generated.`}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {cards.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Your generated flashcards will appear here.</p>
                    ) : (
                        <ul className="space-y-4" data-testid="flashcard-results-list">
                            {cards.map((card) => (
                                <li key={card.card_id}>
                                    <IndexCard
                                        top={
                                            <>
                                                <span>{card.concept_tags.join(", ") || "Flashcard"}</span>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    aria-expanded={revealedCardIds.has(card.card_id)}
                                                    onClick={() => {
                                                        toggleReveal(card.card_id);
                                                    }}
                                                >
                                                    {revealedCardIds.has(card.card_id) ? "Hide answer" : "Reveal answer"}
                                                </Button>
                                            </>
                                        }
                                        question={<Markdown className="space-y-0">{card.question}</Markdown>}
                                    >
                                        {revealedCardIds.has(card.card_id) ? (
                                            <section className="space-y-4 animate-in fade-in-50 duration-200">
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

                                                {card.citations.length > 0 ? (
                                                    <details className="rounded-md border border-border/60 bg-background/70 p-3">
                                                        <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
                                                            Sources ({card.citations.length})
                                                        </summary>
                                                        <ul className="mt-2 space-y-2 text-xs text-muted-foreground">
                                                            {card.citations.map((citation, index) => (
                                                                <li key={`${card.card_id}-${citation.chunk_id}-${index}`} className="space-y-0.5">
                                                                    {citation.doc_id ? (
                                                                        <SourceLink source={citation} />
                                                                    ) : (
                                                                        <p className="font-medium text-foreground">Exam question bank</p>
                                                                    )}
                                                                    {citation.quote ? <p className="break-words italic">&ldquo;{citation.quote}&rdquo;</p> : null}
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </details>
                                                ) : null}
                                            </section>
                                        ) : null}
                                    </IndexCard>
                                </li>
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>
                </TabsContent>
            </Tabs>
        </main>
    );
}
