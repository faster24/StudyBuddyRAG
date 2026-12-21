import type { AdminOverview, AdminUserRow, InviteCode, InviteCreateRequest } from "@/types/type.ts";
import instance from "./instance";

const AdminService = {
    overview: async (): Promise<AdminOverview> => {
        const { data } = await instance.get<AdminOverview>("/admin/overview", { silent: true });
        return data;
    },

    setPaused: async (paused: boolean): Promise<void> => {
        await instance.post("/admin/pause", { paused }, { silent: true });
    },

    invites: async (): Promise<InviteCode[]> => {
        const { data } = await instance.get<{ invites: InviteCode[] }>("/admin/invites", { silent: true });
        return data.invites;
    },

    createInvite: async (payload: InviteCreateRequest): Promise<InviteCode> => {
        const { data } = await instance.post<InviteCode>("/admin/invites", payload, { silent: true });
        return data;
    },

    disableInvite: async (code: string): Promise<void> => {
        await instance.post(`/admin/invites/${encodeURIComponent(code)}/disable`, null, { silent: true });
    },

    users: async (): Promise<AdminUserRow[]> => {
        const { data } = await instance.get<{ users: AdminUserRow[] }>("/admin/users", { silent: true });
        return data.users;
    },

    setBlocked: async (uid: string, blocked: boolean): Promise<void> => {
        await instance.post(`/admin/users/${encodeURIComponent(uid)}/${blocked ? "block" : "unblock"}`, null, { silent: true });
    },
};

export default AdminService;
