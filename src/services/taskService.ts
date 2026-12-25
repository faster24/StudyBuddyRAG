import { CALENDAR_UPDATED_EVENT } from "@/lib/events";
import type { Board, BoardColumn, Homework, Task, TaskFields } from "@/types/type.ts";
import instance from "./instance";

// Due dates have reminders, so those are looked up again after every change
const changed = <T,>(value: T): T => {
    window.dispatchEvent(new Event(CALENDAR_UPDATED_EVENT));
    return value;
};

const taskUrl = (id: string) => `/tasks/${encodeURIComponent(id)}`;

const TaskService = {
    board: async (): Promise<Board> => {
        const { data } = await instance.get<Board>("/tasks", { silent: true });
        return data;
    },

    create: async (title: string): Promise<Task> => {
        const { data } = await instance.post<Task>("/tasks", { title }, { silent: true });
        return data;
    },

    update: async (id: string, changes: Partial<TaskFields> & { timezone?: string }): Promise<Task> => {
        const { data } = await instance.patch<Task>(taskUrl(id), changes, { silent: true });
        return changed(data);
    },

    remove: async (id: string): Promise<void> => {
        await instance.delete(taskUrl(id), { silent: true });
        changed(undefined);
    },

    // Only on the board: nothing changes in Google Classroom
    moveHomework: async (id: string, column: BoardColumn): Promise<Homework> => {
        const { data } = await instance.patch<Homework>(`/tasks/homework/${encodeURIComponent(id)}`, { column }, { silent: true });
        return changed(data);
    },
};

export default TaskService;
