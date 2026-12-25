import { INTEGRATIONS_UPDATED_EVENT } from "@/lib/events";
import type { ClassroomConnection, ClassroomSettings, Disconnected, Integration, IntegrationPermissions, Integrations } from "@/types/type.ts";
import instance from "./instance";

const changed = () => window.dispatchEvent(new Event(INTEGRATIONS_UPDATED_EVENT));

const IntegrationService = {
    list: async (): Promise<Integrations> => {
        const { data } = await instance.get<{ integrations: (Integration | ClassroomConnection)[] }>("/integrations", { silent: true });
        return Object.fromEntries(data.integrations.map((i) => [i.provider, i])) as unknown as Integrations;
    },

    // The Google address to open. `organise` also asks to change mail, not only read it
    connectUrl: async (organise: boolean): Promise<string> => {
        const { data } = await instance.post<{ url: string }>("/integrations/gmail/connect", { organise }, { silent: true });
        return data.url;
    },

    classroomUrl: async (): Promise<string> => {
        const { data } = await instance.post<{ url: string }>("/integrations/classroom/connect", undefined, { silent: true });
        return data.url;
    },

    // Google returns to one page for every service; the answer says which one was connected
    finish: async (state: string, code: string): Promise<Integration | ClassroomConnection> => {
        const { data } = await instance.post<Integration | ClassroomConnection>("/integrations/callback", { state, code }, { silent: true });
        changed();
        return data;
    },

    setPermissions: async (changes: Partial<IntegrationPermissions>): Promise<Integration> => {
        const { data } = await instance.patch<Integration>("/integrations/gmail", changes, { silent: true });
        return data;
    },

    setClassroom: async (changes: Partial<ClassroomSettings>): Promise<void> => {
        await instance.patch("/integrations/classroom", changes, { silent: true });
        changed();
    },

    disconnect: async (provider: keyof Integrations): Promise<Disconnected> => {
        const { data } = await instance.delete<Disconnected>(`/integrations/${provider}`, { silent: true });
        changed();
        return data;
    },
};

export default IntegrationService;
