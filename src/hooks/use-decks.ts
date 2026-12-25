import { useCallback, useEffect, useState } from "react"

import { getErrorMessage } from "@/lib/errors"
import { REVIEW_UPDATED_EVENT } from "@/lib/events"
import FlashcardService from "@/services/flashcardService"
import type { Deck } from "@/types/type.ts"

/** This workspace's decks, reloaded whenever cards or decks change. Null until loaded. */
export function useDecks() {
    const [decks, setDecks] = useState<Deck[] | null>(null)
    const [error, setError] = useState<string | null>(null)

    const load = useCallback(() => FlashcardService.decks().then((found) => {
        setDecks(found)
        setError(null)
    }, (err) => setError(getErrorMessage(err, "We couldn't load your decks."))), [])

    useEffect(() => {
        void load()
        window.addEventListener(REVIEW_UPDATED_EVENT, load)
        return () => window.removeEventListener(REVIEW_UPDATED_EVENT, load)
    }, [load])

    return { decks, error, reload: load }
}
