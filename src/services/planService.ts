import { REVIEW_UPDATED_EVENT, USAGE_UPDATED_EVENT } from "@/lib/events";
import type { ExamPlan, ExamPlanCreateRequest, Flashcard } from "@/types/type.ts";
import instance from "./instance";

const PlanService = {
    list: async (): Promise<ExamPlan[]> => {
        const { data } = await instance.get<{ plans: ExamPlan[] }>("/plans", { silent: true });
        return data.plans;
    },

    create: async (payload: ExamPlanCreateRequest): Promise<ExamPlan> => {
        const { data } = await instance.post<ExamPlan>("/plans", payload, { silent: true });
        return data;
    },

    remove: async (planId: string): Promise<void> => {
        await instance.delete(`/plans/${encodeURIComponent(planId)}`, { silent: true });
    },

    makeTodaysCards: async (planId: string): Promise<{ plan: ExamPlan; cards: Flashcard[] }> => {
        const { data } = await instance.post<{ plan: ExamPlan; cards: Flashcard[] }>(
            `/plans/${encodeURIComponent(planId)}/today`, null, { silent: true },
        );
        window.dispatchEvent(new Event(USAGE_UPDATED_EVENT));
        window.dispatchEvent(new Event(REVIEW_UPDATED_EVENT));
        return data;
    },
};

export default PlanService;
