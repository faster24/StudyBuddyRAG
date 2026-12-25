import instance from "./instance";
import { REVIEW_UPDATED_EVENT, TIMEZONE, USAGE_UPDATED_EVENT } from "@/lib/events";
import type {
    Deck,
    Flashcard,
    FlashcardText,
    FlashcardDueResponse,
    FlashcardReviewResponse,
    FlashcardReviewResult,
    FlashcardGenerateRequest,
    FlashcardGenerateResponse,
    FlashcardListResponse,
} from "@/types/type.ts";

const changed = () => window.dispatchEvent(new Event(REVIEW_UPDATED_EVENT));

const FlashcardService = {
    generate: async (payload: FlashcardGenerateRequest): Promise<FlashcardGenerateResponse> => {
        const { data } = await instance.post<FlashcardGenerateResponse>("/flashcards/generate", { ...payload, tz: TIMEZONE }, { silent: true });
        window.dispatchEvent(new Event(USAGE_UPDATED_EVENT));
        window.dispatchEvent(new Event(REVIEW_UPDATED_EVENT));
        return data;
    },

    another: async (cardIds: string[]): Promise<FlashcardGenerateResponse> => {
        const { data } = await instance.post<FlashcardGenerateResponse>("/flashcards/another", { card_ids: cardIds, tz: TIMEZONE }, { silent: true });
        window.dispatchEvent(new Event(USAGE_UPDATED_EVENT));
        window.dispatchEvent(new Event(REVIEW_UPDATED_EVENT));
        return data;
    },

    set: async (cardIds: string[]): Promise<FlashcardGenerateResponse> => {
        const { data } = await instance.get<FlashcardGenerateResponse>("/flashcards/set", { params: { ids: cardIds.join(",") }, silent: true });
        return data;
    },

    list: async (params: { limit?: number; skip?: number; deck_id?: string; q?: string }): Promise<FlashcardListResponse> => {
        const { data } = await instance.get<FlashcardListResponse>("/flashcards", { params, silent: true });
        return data;
    },

    due: async (limit = 50, deckId = ""): Promise<FlashcardDueResponse> => {
        const { data } = await instance.get<FlashcardDueResponse>("/flashcards/due", { params: { limit, deck_id: deckId }, silent: true });
        return data;
    },

    write: async (card: FlashcardText): Promise<Flashcard> => {
        const { data } = await instance.post<Flashcard>("/flashcards", { ...card, tz: TIMEZONE }, { silent: true });
        changed();
        return data;
    },

    edit: async (cardId: string, card: FlashcardText): Promise<Flashcard> => {
        const { data } = await instance.patch<Flashcard>(`/flashcards/${encodeURIComponent(cardId)}`, card, { silent: true });
        changed();
        return data;
    },

    remove: async (cardId: string): Promise<void> => {
        await instance.delete(`/flashcards/${encodeURIComponent(cardId)}`, { silent: true });
        changed();
    },

    decks: async (): Promise<Deck[]> => {
        const { data } = await instance.get<{ decks: Deck[] }>("/flashcards/decks", { silent: true });
        return data.decks;
    },

    createDeck: async (name: string): Promise<Deck> => {
        const { data } = await instance.post<Deck>("/flashcards/decks", { name }, { silent: true });
        changed();
        return data;
    },

    renameDeck: async (id: string, name: string): Promise<void> => {
        await instance.patch(`/flashcards/decks/${encodeURIComponent(id)}`, { name }, { silent: true });
        changed();
    },

    removeDeck: async (id: string): Promise<void> => {
        await instance.delete(`/flashcards/decks/${encodeURIComponent(id)}`, { silent: true });
        changed();
    },

    review: async (cardId: string, result: FlashcardReviewResult): Promise<FlashcardReviewResponse> => {
        const { data } = await instance.post<FlashcardReviewResponse>(
            `/flashcards/${encodeURIComponent(cardId)}/review`, { result, tz: TIMEZONE }, { silent: true },
        );
        window.dispatchEvent(new Event(REVIEW_UPDATED_EVENT));
        return data;
    },
};

export default FlashcardService;
