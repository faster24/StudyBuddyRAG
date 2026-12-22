import { TIMEZONE, USAGE_UPDATED_EVENT } from "@/lib/events";
import type { AiAction, AiThread, AiThreadSummary } from "@/types/type.ts";
import instance from "./instance";

export type StartThread = {
    action: AiAction;
    selected?: string;
    focus?: string;
    nearby?: string;
    block_ids?: string[];
    message?: string;
    language?: string;
    favorite_ids?: string[];
};

export type FollowUp = { message?: string; suggest?: boolean; selected?: string; block_ids?: string[] };

const threadUrl = (id: string) => `/notebook/threads/${encodeURIComponent(id)}`;

const ask = async (url: string, body: StartThread | FollowUp): Promise<AiThread> => {
    try {
        const { data } = await instance.post<AiThread>(url, { ...body, tz: TIMEZONE }, { silent: true });
        return data;
    } finally {
        window.dispatchEvent(new Event(USAGE_UPDATED_EVENT));
    }
};

const NotebookAiService = {
    list: async (pageId: string): Promise<AiThreadSummary[]> => {
        const { data } = await instance.get<{ threads: AiThreadSummary[] }>(`/notebook/pages/${encodeURIComponent(pageId)}/threads`, { silent: true });
        return data.threads;
    },

    get: async (id: string): Promise<AiThread> => {
        const { data } = await instance.get<AiThread>(threadUrl(id), { silent: true });
        return data;
    },

    start: (pageId: string, body: StartThread) => ask(`/notebook/pages/${encodeURIComponent(pageId)}/threads`, body),

    send: (id: string, body: FollowUp) => ask(`${threadUrl(id)}/messages`, body),

    setStatus: async (id: string, messageId: string, status: "accepted" | "dismissed"): Promise<void> => {
        await instance.patch(`${threadUrl(id)}/messages/${encodeURIComponent(messageId)}`, { status }, { silent: true });
    },

    remove: async (id: string): Promise<void> => {
        await instance.delete(threadUrl(id), { silent: true });
    },
};

export default NotebookAiService;
