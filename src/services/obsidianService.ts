import type { ObsidianLink } from "@/types/type.ts";
import instance, { API_BASE_URL } from "./instance";

const ObsidianService = {
    list: async (): Promise<ObsidianLink[]> => {
        const { data } = await instance.get<{ links: ObsidianLink[] }>("/obsidian/links", { silent: true });
        return data.links;
    },

    // What the student pastes in the plugin: where the server is, the one-time code, and where the app is
    newCode: async (workspaceId: string): Promise<string> => {
        const { data } = await instance.post<{ code: string }>("/obsidian/code", { workspace_id: workspaceId }, { silent: true });
        return `${new URL(API_BASE_URL, window.location.origin).href}#${data.code}#${window.location.origin}`;
    },

    setTutor: async (id: string, tutor: boolean): Promise<ObsidianLink> => {
        const { data } = await instance.patch<ObsidianLink>(`/obsidian/links/${id}`, { tutor }, { silent: true });
        return data;
    },

    disconnect: async (id: string): Promise<void> => {
        await instance.delete(`/obsidian/links/${id}`, { silent: true });
    },
};

export default ObsidianService;
