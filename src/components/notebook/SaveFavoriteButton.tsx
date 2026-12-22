import { useState } from "react"
import { Star } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { getErrorMessage } from "@/lib/errors"
import { cn } from "@/lib/utils"
import FavoriteService, { type FavoriteItem } from "@/services/favoriteService"

export default function SaveFavoriteButton({ item, favoriteId }: { item: FavoriteItem; favoriteId?: string | null }) {
    // What this button last did, shown until the refreshed list agrees. Also covers a source whose favorite
    // sits in another workspace, which the list for this one doesn't include
    const [local, setLocal] = useState<{ basis: string | null | undefined; id: string | null } | null>(null)
    const [busy, setBusy] = useState(false)
    const id = local && local.basis === favoriteId ? local.id : favoriteId ?? null

    const toggle = async () => {
        try {
            setBusy(true)
            if (id) await FavoriteService.remove(id)
            setLocal({ basis: favoriteId, id: id ? null : (await FavoriteService.save(item)).id })
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't update Favorites. Please try again."))
        } finally {
            setBusy(false)
        }
    }

    return (
        <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs text-muted-foreground"
            aria-pressed={Boolean(id)} aria-label="Favorite" disabled={busy} onClick={() => void toggle()}>
            <Star className={cn("h-3.5 w-3.5", id && "fill-current text-primary")} />
            {id ? "Saved" : "Save"}
        </Button>
    )
}
