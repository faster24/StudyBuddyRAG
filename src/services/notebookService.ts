import { NOTEBOOK_UPDATED_EVENT } from "@/lib/events";
import type { PageBody } from "@/lib/pageSaver";
import type { NotebookPage, NotebookPageSummary } from "@/types/type.ts";
import instance from "./instance";

const changed = <T,>(value: T): T => {
    window.dispatchEvent(new Event(NOTEBOOK_UPDATED_EVENT));
    return value;
};

const pageUrl = (id: string) => `/notebook/pages/${encodeURIComponent(id)}`;

const NotebookService = {
    list: async (params?: { q?: string; trashed?: boolean }): Promise<NotebookPageSummary[]> => {
        const { data } = await instance.get<{ pages: NotebookPageSummary[] }>("/notebook/pages", { params, silent: true });
        return data.pages;
    },

    get: async (id: string): Promise<NotebookPage> => {
        const { data } = await instance.get<NotebookPage>(pageUrl(id), { silent: true });
        return data;
    },

    create: async (page: Partial<PageBody> & { parent_id?: string | null }): Promise<NotebookPage> => {
        const { data } = await instance.post<NotebookPage>("/notebook/pages", page, { silent: true });
        return changed(data);
    },

    // No update event: this runs every few seconds while typing. The page view announces title changes itself.
    saveContent: async (id: string, body: PageBody & { base_version: number }): Promise<NotebookPageSummary> => {
        const { data } = await instance.put<NotebookPageSummary>(`${pageUrl(id)}/content`, body, { silent: true });
        return data;
    },

    update: async (id: string, changes: Partial<Pick<NotebookPageSummary, "icon" | "cover" | "pinned" | "parent_id">>): Promise<NotebookPageSummary> => {
        const { data } = await instance.patch<NotebookPageSummary>(pageUrl(id), changes, { silent: true });
        return changed(data);
    },

    trash: async (id: string): Promise<void> => {
        await instance.delete(pageUrl(id), { silent: true });
        changed(undefined);
    },

    restore: async (id: string): Promise<NotebookPageSummary> => {
        const { data } = await instance.post<NotebookPageSummary>(`${pageUrl(id)}/restore`, null, { silent: true });
        return changed(data);
    },

    removeForever: async (id: string): Promise<void> => {
        await instance.delete(`${pageUrl(id)}/permanent`, { silent: true });
        changed(undefined);
    },
};

export default NotebookService;
