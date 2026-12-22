import { useEffect, useState } from "react"

import { FAVORITES_UPDATED_EVENT } from "@/lib/events"
import FavoriteService from "@/services/favoriteService"

/** Favorite ids by source_key, for showing which stars are on. Null until loaded. */
export function useSavedFavorites(): Map<string, string> | null {
    const [saved, setSaved] = useState<Map<string, string> | null>(null)

    useEffect(() => {
        let latest = 0
        const load = () => {
            const request = ++latest
            // If it can't load, stars show as off; saving again is harmless and returns the existing favorite
            FavoriteService.list().then(
                (list) => request === latest && setSaved(new Map(list.map((f) => [f.source_key, f.id]))),
                () => {},
            )
        }
        load()
        window.addEventListener(FAVORITES_UPDATED_EVENT, load)
        return () => {
            latest = -1
            window.removeEventListener(FAVORITES_UPDATED_EVENT, load)
        }
    }, [])

    return saved
}
