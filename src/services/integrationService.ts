import type { Integration, IntegrationPermissions } from "@/types/type.ts";
import instance from "./instance";

const IntegrationService = {
    list: async (): Promise<Integration[]> => {
        const { data } = await instance.get<{ integrations: Integration[] }>("/integrations", { silent: true });
        return data.integrations;
    },

    // The Google address to open. `organise` also asks to change mail, not only read it
    connectUrl: async (organise: boolean): Promise<string> => {
        const { data } = await instance.post<{ url: string }>("/integrations/gmail/connect", { organise }, { silent: true });
        return data.url;
    },

    finish: async (state: string, code: string): Promise<Integration> => {
        const { data } = await instance.post<Integration>("/integrations/gmail/callback", { state, code }, { silent: true });
        return data;
    },

    setPermissions: async (changes: Partial<IntegrationPermissions>): Promise<Integration> => {
        const { data } = await instance.patch<Integration>("/integrations/gmail", changes, { silent: true });
        return data;
    },

    // False if Google couldn't be told; everything kept here is deleted either way
    disconnect: async (): Promise<boolean> => {
        const { data } = await instance.delete<{ revoked: boolean }>("/integrations/gmail", { silent: true });
        return data.revoked;
    },
};

export default IntegrationService;
