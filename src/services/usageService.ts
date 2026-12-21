import type { UsageToday } from "@/types/type.ts";
import instance from "./instance";

const UsageService = {
    today: async (): Promise<UsageToday> => {
        const { data } = await instance.get<UsageToday>("/usage/today", { silent: true });
        return data;
    },
};

export default UsageService;
