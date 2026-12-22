import { FAVORITES_UPDATED_EVENT } from "@/lib/events";
import type { Favorite, FavoriteSummary } from "@/types/type.ts";
import instance from "./instance";

export type FavoriteItem = { message_id: string } | { doc_id: string; chunk_index: number };

const changed = <T,>(value: T): T => {
    window.dispatchEvent(new Event(FAVORITES_UPDATED_EVENT));
    return value;
};

const FavoriteService = {
    list: async (q?: string): Promise<FavoriteSummary[]> => {
        const { data } = await instance.get<{ favorites: FavoriteSummary[] }>("/notebook/favorites", { params: { q }, silent: true });
        return data.favorites;
    },

    get: async (id: string): Promise<Favorite> => {
        const { data } = await instance.get<Favorite>(`/notebook/favorites/${encodeURIComponent(id)}`, { silent: true });
        return data;
    },

    save: async (item: FavoriteItem): Promise<Favorite> => {
        const kind = "message_id" in item ? "chat" : "passage";
        const { data } = await instance.post<Favorite>(`/notebook/favorites/${kind}`, item, { silent: true });
        return changed(data);
    },

    remove: async (id: string): Promise<void> => {
        await instance.delete(`/notebook/favorites/${encodeURIComponent(id)}`, { silent: true });
        changed(undefined);
    },
};

export default FavoriteService;
