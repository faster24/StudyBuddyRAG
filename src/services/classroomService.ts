import { CALENDAR_UPDATED_EVENT, CLASSROOM_UPDATED_EVENT } from "@/lib/events";
import type { Announcement, Homework } from "@/types/type.ts";
import instance from "./instance";

const ClassroomService = {
    // Without `force` this does nothing when it isn't connected, or was synced in the last half hour
    sync: async (force: boolean): Promise<{ synced: boolean; failed: number }> => {
        const { data } = await instance.post<{ synced: boolean; failed: number }>("/classroom/sync", { force }, { silent: true });
        if (data.synced) {
            window.dispatchEvent(new Event(CLASSROOM_UPDATED_EVENT));
            // Homework has reminders too
            window.dispatchEvent(new Event(CALENDAR_UPDATED_EVENT));
        }
        return data;
    },

    homework: async (): Promise<Homework[]> => {
        const { data } = await instance.get<{ homework: Homework[] }>("/classroom/homework", { silent: true });
        return data.homework;
    },

    announcements: async (): Promise<Announcement[]> => {
        const { data } = await instance.get<{ announcements: Announcement[] }>("/classroom/announcements", { silent: true });
        return data.announcements;
    },
};

export default ClassroomService;
