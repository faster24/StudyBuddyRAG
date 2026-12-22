import instance from "./instance";
import { REVIEW_UPDATED_EVENT, TIMEZONE, USAGE_UPDATED_EVENT } from "@/lib/events";
import type {
    FlashcardDueResponse,
    FlashcardReviewResponse,
    FlashcardReviewResult,
    FlashcardGenerateRequest,
    FlashcardGenerateResponse,
    FlashcardListResponse,
} from "@/types/type.ts";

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

    list: async (limit?: number): Promise<FlashcardListResponse> => {
        const { data } = await instance.get<FlashcardListResponse>("/flashcards", {
            params: limit !== undefined ? { limit } : undefined,
            silent: true,
        });
        return data;
    },

    due: async (limit = 50): Promise<FlashcardDueResponse> => {
        const { data } = await instance.get<FlashcardDueResponse>("/flashcards/due", { params: { limit }, silent: true });
        return data;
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
