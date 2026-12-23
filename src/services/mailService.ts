import { TIMEZONE, USAGE_UPDATED_EVENT } from "@/lib/events";
import type { MailAction, MailAnswer, MailFinding } from "@/types/type.ts";
import instance from "./instance";

// Each part reads up to 15 mails; the server says when more are waiting
const MAX_PARTS = 5;

const findingUrl = (id: string) => `/mail/findings/${encodeURIComponent(id)}`;
const replyUrl = (id: string) => `/mail/replies/${encodeURIComponent(id)}`;

const MailService = {
    // How many new things were found. Without `force`, the server skips a check that comes too soon
    check: async (force: boolean): Promise<number> => {
        let found = 0;
        for (let part = 0; part < MAX_PARTS; part++) {
            const { data } = await instance.post<{ new: number; more: boolean }>("/mail/check", { tz: TIMEZONE, force }, { silent: true });
            found += data.new;
            if (!data.more) break;
        }
        return found;
    },

    findings: async (): Promise<MailFinding[]> => {
        const { data } = await instance.get<{ findings: MailFinding[] }>("/mail/findings", { params: { tz: TIMEZONE }, silent: true });
        return data.findings;
    },

    updateFinding: async (id: string, changes: { in_calendar?: boolean; dismissed?: boolean }): Promise<void> => {
        await instance.patch(findingUrl(id), changes, { silent: true });
    },

    saveToKnowledgeBase: async (id: string): Promise<void> => {
        await instance.post(`${findingUrl(id)}/knowledge-base`, undefined, { silent: true });
    },

    ask: async (text: string): Promise<MailAnswer> => {
        const { data } = await instance.post<MailAnswer>("/mail/ask", { text, tz: TIMEZONE }, { silent: true });
        window.dispatchEvent(new Event(USAGE_UPDATED_EVENT));
        return data;
    },

    actions: async (): Promise<MailAction[]> => {
        const { data } = await instance.get<{ actions: MailAction[] }>("/mail/actions", { silent: true });
        return data.actions;
    },

    undo: async (id: string): Promise<MailAction> => {
        const { data } = await instance.post<MailAction>(`/mail/actions/${encodeURIComponent(id)}/undo`, undefined, { silent: true });
        return data;
    },

    finishReply: async (id: string, how: "send" | "draft", text: { subject: string; body: string }): Promise<MailAction> => {
        const { data } = await instance.post<MailAction>(`${replyUrl(id)}/${how}`, text, { silent: true });
        return data;
    },

    discardReply: async (id: string): Promise<MailAction> => {
        const { data } = await instance.post<MailAction>(`${replyUrl(id)}/discard`, undefined, { silent: true });
        return data;
    },
};

export default MailService;
