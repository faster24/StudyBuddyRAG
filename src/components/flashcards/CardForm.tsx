import { type FormEvent, useRef, useState } from "react"
import { Plus } from "lucide-react"
import { toast } from "sonner"

import DeckSelect from "@/components/flashcards/DeckSelect"
import FlashcardAnswer from "@/components/FlashcardAnswer"
import IndexCard from "@/components/IndexCard"
import Markdown from "@/components/Markdown"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useDecks } from "@/hooks/use-decks"
import { askText } from "@/lib/dialogs"
import { getErrorMessage } from "@/lib/errors"
import FlashcardService from "@/services/flashcardService"
import type { Flashcard } from "@/types/type.ts"

/** Writes new cards one after another, or edits `card`. */
export default function CardForm({ card, onSaved }: { card?: Flashcard; onSaved?: () => void }) {
    const { decks, error: decksError, reload } = useDecks()
    const [deckId, setDeckId] = useState<string | null>(null)
    const [question, setQuestion] = useState(card?.question ?? "")
    const [answer, setAnswer] = useState(card?.answer ?? "")
    const [explanation, setExplanation] = useState(card?.explanation ?? "")
    const [preview, setPreview] = useState(false)
    const [busy, setBusy] = useState(false)
    const [saved, setSaved] = useState(0)
    const questionRef = useRef<HTMLTextAreaElement>(null)

    const general = decks?.find((d) => d.is_general)
    const wanted = deckId ?? card?.deck_id ?? ""
    // "" is General. So is a deck that was deleted in another tab
    const chosen = decks?.find((d) => d.id === wanted && !d.is_general)?.id ?? ""

    const addDeck = async () => {
        const name = await askText({ title: "New deck", label: "Deck name", maxLength: 60, action: "Add deck" })
        if (!name) return
        try {
            setBusy(true)
            const deck = await FlashcardService.createDeck(name)
            await reload()
            setDeckId(deck.id)
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't make that deck. Names can be up to 60 characters."))
        } finally {
            setBusy(false)
        }
    }

    const save = async (event: FormEvent) => {
        event.preventDefault()
        if (busy || !question.trim() || !answer.trim()) return
        const text = { question, answer, explanation }
        try {
            setBusy(true)
            if (card) {
                const deck_id = chosen || general?.id
                await FlashcardService.edit(card.card_id, { ...text, ...(deck_id && { deck_id }) })
                toast.success("Card saved")
            } else {
                await FlashcardService.write({ ...text, ...(chosen && { deck_id: chosen }) })
                setQuestion("")
                setAnswer("")
                setExplanation("")
                setSaved((n) => n + 1)
                questionRef.current?.focus()
            }
            onSaved?.()
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't save this card. Please try again."))
        } finally {
            setBusy(false)
        }
    }

    return (
        <form className="space-y-4" onSubmit={(e) => void save(e)}>
            <div className="space-y-2">
                <label htmlFor="card-deck" className="text-sm font-medium">Deck</label>
                <div className="flex gap-2">
                    <DeckSelect id="card-deck" decks={decks} value={chosen} onChange={setDeckId} disabled={busy} />
                    <Button type="button" variant="outline" disabled={busy} onClick={() => void addDeck()}><Plus className="size-4" /> New deck</Button>
                </div>
                {decksError ? (
                    <p role="alert" className="text-sm text-destructive">
                        {decksError} <button type="button" className="underline" onClick={() => void reload()}>Retry</button>
                    </p>
                ) : null}
            </div>
            <div className="space-y-2">
                <label htmlFor="card-question" className="text-sm font-medium">Question</label>
                {/* Not disabled while saving: that would drop the cursor, which goes back here for the next card */}
                <Textarea id="card-question" ref={questionRef} rows={3} required maxLength={2000} readOnly={busy} value={question} onChange={(e) => setQuestion(e.target.value)} />
            </div>
            <div className="space-y-2">
                <label htmlFor="card-answer" className="text-sm font-medium">Answer</label>
                <Textarea id="card-answer" rows={3} required maxLength={4000} readOnly={busy} value={answer} onChange={(e) => setAnswer(e.target.value)} />
            </div>
            <div className="space-y-2">
                <label htmlFor="card-why" className="text-sm font-medium">Why (optional)</label>
                <Textarea id="card-why" rows={2} maxLength={4000} readOnly={busy} value={explanation} onChange={(e) => setExplanation(e.target.value)} aria-describedby="card-help" />
                <p id="card-help" className="text-sm text-muted-foreground">The reasoning or an example. Markdown and maths like $x^2$ work in all three.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={busy || !question.trim() || !answer.trim()}>
                    {busy ? <Spinner className="h-4 w-4" /> : null}
                    {card ? "Save changes" : "Add card"}
                </Button>
                <Button type="button" variant="outline" aria-pressed={preview} onClick={() => setPreview((on) => !on)}>{preview ? "Hide preview" : "Preview"}</Button>
                {!card ? <p role="status" className="text-sm text-muted-foreground">{saved ? `${saved} ${saved === 1 ? "card" : "cards"} added. Due today.` : ""}</p> : null}
            </div>
            {preview ? (
                <IndexCard top={<span>{(chosen ? decks?.find((d) => d.id === chosen) : general)?.name ?? "Flashcard"}</span>}
                           question={<Markdown className="space-y-0">{question || "Your question"}</Markdown>}>
                    <FlashcardAnswer card={{ answer: answer || "Your answer", explanation, citations: [] }} />
                </IndexCard>
            ) : null}
        </form>
    )
}
