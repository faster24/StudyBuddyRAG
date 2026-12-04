import { TIMEZONE } from "@/lib/progress"
import type { Equipped, Progress } from "@/types/type.ts"
import instance from "./instance"

const ProgressService = {
    get: async (): Promise<Progress> => {
        const { data } = await instance.get<Progress>("/progress", { params: { tz: TIMEZONE }, silent: true })
        return data
    },

    equip: async (changes: Partial<Equipped>): Promise<Progress> => {
        const { data } = await instance.patch<Progress>("/progress/equipped", changes, {
            params: { tz: TIMEZONE },
            silent: true,
        })
        return data
    },
}

export default ProgressService
