import { useCallback, useEffect, useRef, useState } from "react"
import { Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"

import CardForm from "@/components/flashcards/CardForm"
import DeckSelect from "@/components/flashcards/DeckSelect"
import FlashcardAnswer from "@/components/FlashcardAnswer"
import Markdown from "@/components/Markdown"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { useDecks } from "@/hooks/use-decks"
import { askText, confirm } from "@/lib/dialogs"
import { getErrorMessage } from "@/lib/errors"
import FlashcardService from "@/services/flashcardService"
import type { Deck, Flashcard } from "@/types/type.ts"

const PAGE = 30
const count = (n: number) => `${n} ${n === 1 ? "card" : "cards"}`

/** Every card in the workspace, to find, fix, move or delete. */
export default function AllCards() {
    const { decks } = useDecks()
    const [deckId, setDeckId] = useState("")
    const [query, setQuery] = useState("")
    const [found, setFound] = useState<{ cards: Flashcard[]; total: number } | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [editing, setEditing] = useState<Flashcard | null>(null)
    const [busy, setBusy] = useState(false)
    // Only the newest request may change the list
    const latest = useRef(0)
    const q = query.trim()
    const deck = decks?.find((d) => d.id === deckId)

    /** The first `limit` cards, or with `after`, the next page behind them. */
    const load = useCallback(async (limit: number, after: Flashcard[] = []) => {
        const mine = ++latest.current
        try {
            const next = await FlashcardService.list({ limit, skip: after.length, deck_id: deckId, q })
            if (mine !== latest.current) return
            // A card added meanwhile shifts the pages, so the same card can come twice
            const known = new Set(after.map((c) => c.card_id))
            setFound({ cards: [...after, ...next.cards.filter((c) => !known.has(c.card_id))], total: next.total })
            setError(null)
        } catch (err) {
            if (mine === latest.current) setError(getErrorMessage(err, "We couldn't load your cards."))
        }
    }, [deckId, q])

    useEffect(() => {
        const timer = window.setTimeout(() => void load(PAGE), q ? 300 : 0)
        return () => window.clearTimeout(timer)
    }, [load, q])

    // As many as are shown now, up to what one request allows
    const refresh = () => load(Math.min(Math.max(found?.cards.length ?? 0, PAGE), 200))

    const run = async (work: () => Promise<unknown>, done: string) => {
        try {
            setBusy(true)
            await work()
            toast.success(done)
            return true
        } catch (err) {
            toast.error(getErrorMessage(err, "That didn't work. Please try again."))
            return false
        } finally {
            setBusy(false)
        }
    }

    const removeCard = async (card: Flashcard) => {
        if (!(await confirm({
            title: "Delete this card?", description: "It also disappears from any notebook page that shows it. This can't be undone.", action: "Delete card", destructive: true,
        }))) return
        if (await run(() => FlashcardService.remove(card.card_id), "Card deleted")) await refresh()
    }

    const renameDeck = async (d: Deck) => {
        const name = await askText({ title: "Rename this deck", label: "Deck name", value: d.name, maxLength: 60, action: "Rename" })
        if (name && name !== d.name) await run(() => FlashcardService.renameDeck(d.id, name), "Deck renamed")
    }

    const removeDeck = async (d: Deck) => {
        const cards = d.total ? ` and its ${count(d.total)} will be deleted. They also disappear from any notebook page that shows them.` : " will be deleted."
        if (!(await confirm({ title: "Delete this deck?", description: `"${d.name}"${cards} This can't be undone.`, action: "Delete deck", destructive: true }))) return
        if (await run(() => FlashcardService.removeDeck(d.id), "Deck deleted")) setDeckId("")
    }

    return (
        <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                    <label htmlFor="cards-search" className="text-sm font-medium">Search</label>
                    <Input id="cards-search" type="search" maxLength={200} placeholder="Words in the question or answer" value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
                <div className="space-y-2">
                    <label htmlFor="cards-deck" className="text-sm font-medium">Deck</label>
                    <DeckSelect id="cards-deck" decks={decks} value={deck ? deckId : ""} onChange={setDeckId} all="All decks" count="total" />
                </div>
            </div>
            {deck ? (
                <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void renameDeck(deck)}>Rename deck</Button>
                    {deck.is_general ? null : <Button type="button" size="sm" variant="outline" className="text-destructive" disabled={busy} onClick={() => void removeDeck(deck)}>Delete deck</Button>}
                </div>
            ) : null}

            {error ? (
                <div role="alert" className="space-y-2 text-sm">
                    <p className="text-destructive">{error}</p>
                    <Button type="button" size="sm" variant="outline" onClick={() => void refresh()}>Retry</Button>
                </div>
            ) : null}
            {!found && !error ? <Skeleton className="h-40 w-full" /> : null}
            {found ? (
                <>
                    <p role="status" className="text-sm text-muted-foreground">
                        {found.total ? count(found.total) : q ? "No cards match." : "No cards here yet."}
                    </p>
                    {found.cards.length ? (
                        <ul className="divide-y rounded-xl border bg-card">
                            {found.cards.map((card) => (
                                <li key={card.card_id} className="flex items-start gap-2 p-3">
                                    <details className="min-w-0 flex-1">
                                        <summary className="cursor-pointer break-words font-medium"><Markdown className="inline-block max-w-[calc(100%-1.5rem)] space-y-0 align-top">{card.question}</Markdown></summary>
                                        <div className="pt-3"><FlashcardAnswer card={card} /></div>
                                    </details>
                                    <div className="flex shrink-0">
                                        <Button type="button" size="icon" variant="ghost" aria-label="Edit card" disabled={busy} onClick={() => setEditing(card)}><Pencil className="size-4" /></Button>
                                        <Button type="button" size="icon" variant="ghost" aria-label="Delete card" className="text-destructive" disabled={busy} onClick={() => void removeCard(card)}><Trash2 className="size-4" /></Button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    {found.cards.length < found.total ? <Button type="button" variant="outline" onClick={() => void load(PAGE, found.cards)}>Load more</Button> : null}
                </>
            ) : null}

            <Sheet open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null) }}>
                <SheetContent className="w-full space-y-4 overflow-y-auto sm:max-w-lg">
                    <SheetHeader>
                        <SheetTitle>Edit card</SheetTitle>
                        <SheetDescription>Its review dates stay the same.</SheetDescription>
                    </SheetHeader>
                    {editing ? <CardForm key={editing.card_id} card={editing} onSaved={() => { setEditing(null); void refresh() }} /> : null}
                </SheetContent>
            </Sheet>
        </div>
    )
}
