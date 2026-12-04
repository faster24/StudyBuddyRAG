import { TIMEZONE } from "@/lib/progress";
import instance from "./instance";
import type {
    FlashcardGenerateRequest,
    FlashcardGenerateResponse,
    FlashcardListResponse,
    FlashcardReviewResponse,
} from "@/types/type.ts";

const FlashcardService = {
    generate: async (payload: FlashcardGenerateRequest): Promise<FlashcardGenerateResponse> => {
        const { data } = await instance.post<FlashcardGenerateResponse>("/flashcards/generate", { ...payload, tz: TIMEZONE }, { silent: true });
        return data;
    },

    list: async (limit?: number): Promise<FlashcardListResponse> => {
        const { data } = await instance.get<FlashcardListResponse>("/flashcards", {
            params: limit !== undefined ? { limit } : undefined,
            silent: true,
        });
        return data;
    },

    review: async (cardId: string, result: "know" | "again"): Promise<FlashcardReviewResponse> => {
        const { data } = await instance.post<FlashcardReviewResponse>(
            `/flashcards/${cardId}/review`,
            { result, tz: TIMEZONE },
            { silent: true },
        );
        return data;
    },
};

export default FlashcardService;
