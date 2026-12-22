import { WORKSPACES_UPDATED_EVENT } from "@/lib/events";
import type { Workspace } from "@/types/type.ts";
import instance from "./instance";

const changed = <T,>(value: T): T => {
    window.dispatchEvent(new Event(WORKSPACES_UPDATED_EVENT));
    return value;
};

const WorkspaceService = {
    list: async (): Promise<Workspace[]> => {
        const { data } = await instance.get<{ workspaces: Workspace[] }>("/workspaces", { silent: true });
        return data.workspaces;
    },

    create: async (name: string, instructions = ""): Promise<Workspace> => {
        const { data } = await instance.post<Workspace>("/workspaces", { name, instructions }, { silent: true });
        return changed(data);
    },

    update: async (id: string, changes: Partial<Pick<Workspace, "name" | "instructions" | "archived">>): Promise<Workspace> => {
        const { data } = await instance.patch<Workspace>(`/workspaces/${id}`, changes, { silent: true });
        return changed(data);
    },

    remove: async (id: string): Promise<void> => {
        await instance.delete(`/workspaces/${id}`, { silent: true });
        changed(undefined);
    },

    moveDocument: async (documentId: string, workspaceId: string): Promise<void> => {
        await instance.post(`/documents/${documentId}/move`, { workspace_id: workspaceId }, { silent: true });
    },
};

export default WorkspaceService;
