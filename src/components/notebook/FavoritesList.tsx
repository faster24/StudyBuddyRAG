import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { FileText, MessageCircleMore, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"

import Markdown from "@/components/Markdown"
import SourceLink from "@/components/SourceLink"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { confirm } from "@/lib/dialogs"
import { getErrorMessage } from "@/lib/errors"
import { FAVORITES_UPDATED_EVENT } from "@/lib/events"
import { describeSource } from "@/lib/sources"
import { cn } from "@/lib/utils"
import FavoriteService from "@/services/favoriteService"
import type { ChatSource, Favorite, FavoriteSummary } from "@/types/type.ts"

type FavoritesListProps = { onInsert?: (favorite: Favorite) => void; picked?: string[]; onPick?: (id: string) => void }

function FavoriteCard({ favorite, onInsert, picked, onPick }: { favorite: FavoriteSummary; picked?: boolean } & Pick<FavoritesListProps, "onInsert" | "onPick">) {
    const [full, setFull] = useState<Favorite | null>(null)
    const [open, setOpen] = useState(false)
    const [busy, setBusy] = useState(false)
    const chat = favorite.kind === "chat"
    const text = open && full ? full.text : favorite.preview
    const Icon = chat ? MessageCircleMore : FileText

    const run = async (action: () => Promise<void>) => {
        try {
            setBusy(true)
            await action()
        } catch (err) {
            toast.error(getErrorMessage(err, "That didn't work. Please try again."))
        } finally {
            setBusy(false)
        }
    }
    const load = async () => {
        const loaded = full ?? await FavoriteService.get(favorite.id)
        setFull(loaded)
        return loaded
    }

    return (
        <li className="space-y-2 rounded-xl border bg-card p-4 text-sm">
            <p className="flex items-start gap-2 font-medium">
                <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span className="line-clamp-2 min-w-0 break-words">{chat ? favorite.question || "Chat answer" : "Passage"}</span>
            </p>
            <div className={cn("text-muted-foreground", !open && "max-h-24 overflow-hidden")}>
                {chat ? <Markdown>{text}</Markdown> : <p className="whitespace-pre-wrap break-words">{text}</p>}
            </div>
            {favorite.sources.length ? (
                <ul className="space-y-1 text-xs text-muted-foreground">
                    {favorite.sources.map((source, i) => (
                        <li key={i}>{source.doc_id ? <SourceLink source={source} available={source.available} /> : describeSource(source as ChatSource)}</li>
                    ))}
                </ul>
            ) : null}
            <div className="flex flex-wrap gap-2">
                {onInsert ? (
                    <Button size="sm" disabled={busy} onClick={() => void run(async () => onInsert(await load()))}><Plus className="size-4" /> Insert</Button>
                ) : null}
                {onPick ? (
                    <Button type="button" size="sm" variant={picked ? "default" : "outline"} aria-pressed={picked} onClick={() => onPick(favorite.id)}>{picked ? "Added" : "Add"}</Button>
                ) : null}
                <Button type="button" size="sm" variant="outline" disabled={busy} aria-expanded={open}
                    onClick={() => void run(async () => { await load(); setOpen(!open) })}>{open ? "Show less" : "Show all"}</Button>
                {onInsert || onPick ? null : (
                    <Button size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={async () => {
                        if (await confirm({ title: "Delete this favorite?", description: "If its chat or document is gone, this copy can't be recovered.", action: "Delete favorite", destructive: true })) {
                            void run(() => FavoriteService.remove(favorite.id))
                        }
                    }}><Trash2 className="size-4" /> Delete</Button>
                )}
            </div>
        </li>
    )
}

/** Saved chat answers and passages: to browse (with Delete), insert one (`onInsert`), or choose several (`onPick`). */
export default function FavoritesList({ onInsert, picked, onPick }: FavoritesListProps) {
    const [query, setQuery] = useState("")
    const [found, setFound] = useState<{ q: string; list: FavoriteSummary[] } | null>(null)
    const [error, setError] = useState<string | null>(null)
    const q = query.trim()

    useEffect(() => {
        let latest = 0
        const load = () => {
            const request = ++latest
            FavoriteService.list(q || undefined).then(
                (list) => { if (request === latest) { setFound({ q, list }); setError(null) } },
                (err) => { if (request === latest) setError(getErrorMessage(err, "Favorites couldn't be loaded.")) },
            )
        }
        const timer = window.setTimeout(load, q ? 300 : 0)
        window.addEventListener(FAVORITES_UPDATED_EVENT, load)
        return () => {
            latest = -1
            window.clearTimeout(timer)
            window.removeEventListener(FAVORITES_UPDATED_EVENT, load)
        }
    }, [q])

    const none = found && !found.list.length
    return (
        <div className="space-y-4">
            {none && !found.q && !q ? null : (
                <Input type="search" autoFocus={Boolean(onInsert)} value={query} onChange={(event) => setQuery(event.target.value)} maxLength={100}
                    // Enter would submit the form this list can sit in
                    onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault() }}
                    placeholder="Search favorites" aria-label="Search favorites" />
            )}
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p>
                : !found ? <Skeleton className="h-40 w-full rounded-xl" />
                    : none ? (
                        found.q ? <p className="text-sm text-muted-foreground">No favorites match "{found.q}".</p> : (
                            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                                <p>Nothing saved yet. Press Save under an answer in <Link to="/chat" className="text-primary underline">Chat</Link>, or under a passage in a <Link to="/knowledge-base" className="text-primary underline">Knowledge Base</Link> document.</p>
                            </div>
                        )
                    ) : (
                        <ul aria-label="Favorites" className={cn("grid gap-3", !onInsert && !onPick && "md:grid-cols-2")}>
                            {found.list.map((favorite) => <FavoriteCard key={favorite.id} favorite={favorite} onInsert={onInsert} picked={picked?.includes(favorite.id)} onPick={onPick} />)}
                        </ul>
                    )}
        </div>
    )
}
