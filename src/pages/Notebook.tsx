import { lazy, Suspense, useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { FileText, NotebookPen, Pin, Plus, RotateCcw, Trash2 } from "lucide-react"
import { toast } from "sonner"

import PageTree from "@/components/notebook/PageTree"
import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useNotebookPages } from "@/hooks/use-notebook-pages"
import { getErrorMessage } from "@/lib/errors"
import { NOTEBOOK_UPDATED_EVENT } from "@/lib/events"
import { pageTitle } from "@/lib/pageTree"
import NotebookService from "@/services/notebookService"
import type { NotebookPageSummary } from "@/types/type.ts"

const FavoritesList = lazy(() => import("@/components/notebook/FavoritesList"))

const RECENT = 6

const shortDate = (value: string) => new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" })

function PageCards({ title, pages }: { title: string; pages: NotebookPageSummary[] }) {
    if (!pages.length) return null
    return (
        <section className="space-y-3">
            <h2 className="text-sm font-semibold text-muted-foreground">{title}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {pages.map((page) => (
                    <li key={page.id}>
                        <Link to={`/notebook/${page.id}`} className="block h-full space-y-1 rounded-xl border bg-card p-4 transition-colors hover:border-primary/50">
                            <span className="flex items-center gap-2 font-medium">
                                {page.icon ? <span aria-hidden="true">{page.icon}</span> : <FileText className="size-4 shrink-0 text-muted-foreground" />}
                                <span className="truncate">{pageTitle(page)}</span>
                                {page.pinned ? <Pin className="ml-auto size-3.5 shrink-0 text-primary" aria-label="Pinned" /> : null}
                            </span>
                            <span className="line-clamp-2 text-sm text-muted-foreground">{page.preview || "Empty page"}</span>
                            <span className="block text-xs text-muted-foreground">Edited {shortDate(page.updated_at)}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    )
}

function Trash() {
    const [pages, setPages] = useState<NotebookPageSummary[] | null>(null)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        const load = () => NotebookService.list({ trashed: true }).then(
            (next) => { setPages(next); setError(null) },
            (err) => setError(getErrorMessage(err, "Trash couldn't be loaded.")),
        )
        void load()
        window.addEventListener(NOTEBOOK_UPDATED_EVENT, load)
        return () => window.removeEventListener(NOTEBOOK_UPDATED_EVENT, load)
    }, [])

    const run = async (action: () => Promise<unknown>, done: string) => {
        try {
            await action()
            toast.success(done)
        } catch (err) {
            toast.error(getErrorMessage(err, "That didn't work. Please try again."))
        }
    }

    if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>
    if (!pages) return <Skeleton className="h-32 w-full rounded-xl" />
    if (!pages.length) return <p className="text-sm text-muted-foreground">Trash is empty.</p>
    return (
        <ul className="divide-y rounded-xl border bg-card">
            {pages.map((page) => (
                <li key={page.id} className="flex flex-wrap items-center gap-2 p-3">
                    <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{page.icon} {pageTitle(page)}</p>
                        <p className="truncate text-sm text-muted-foreground">{page.preview || "Empty page"}</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => void run(() => NotebookService.restore(page.id), `Restored ${pageTitle(page)}`)}>
                        <RotateCcw className="size-4" /> Restore
                    </Button>
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => {
                        if (window.confirm(`Permanently delete "${pageTitle(page)}"? This can't be undone.`)) {
                            void run(() => NotebookService.removeForever(page.id), `Deleted ${pageTitle(page)}`)
                        }
                    }}>
                        <Trash2 className="size-4" /> Delete permanently
                    </Button>
                </li>
            ))}
        </ul>
    )
}

export default function Notebook() {
    const navigate = useNavigate()
    const { pages, error } = useNotebookPages()
    const [query, setQuery] = useState("")
    const [found, setFound] = useState<{ q: string; pages: NotebookPageSummary[] } | null>(null)
    const [searchError, setSearchError] = useState<string | null>(null)
    const q = query.trim()

    useEffect(() => {
        if (!q) return
        let active = true
        const timer = window.setTimeout(() => {
            NotebookService.list({ q }).then(
                (next) => { if (active) { setFound({ q, pages: next }); setSearchError(null) } },
                (err) => active && setSearchError(getErrorMessage(err, "Search didn't work. Please try again.")),
            )
        }, 300)
        return () => {
            active = false
            window.clearTimeout(timer)
        }
    }, [q])

    const add = async (parentId?: string) => {
        try {
            navigate(`/notebook/${(await NotebookService.create({ parent_id: parentId })).id}`)
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't create a page. Please try again."))
        }
    }

    return (
        <main className="mx-auto w-full max-w-5xl space-y-6">
            <PageHeader icon={NotebookPen} title="Notebook" description="Your own notes for this workspace."
                actions={<Button onClick={() => void add()}><Plus className="size-4" /> New page</Button>} />

            <Tabs defaultValue="pages" className="space-y-6">
                <TabsList>
                    <TabsTrigger value="pages">Pages</TabsTrigger>
                    <TabsTrigger value="favorites">Favorites</TabsTrigger>
                    <TabsTrigger value="trash">Trash</TabsTrigger>
                </TabsList>
                <TabsContent value="pages" className="space-y-6">
                    {error ? (
                        <Alert variant="destructive"><AlertTitle>Can't open your notebook</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>
                    ) : !pages ? (
                        <Skeleton className="h-64 w-full rounded-xl" />
                    ) : !pages.length ? (
                        <div className="space-y-3 rounded-xl border border-dashed p-10 text-center">
                            <p className="text-muted-foreground">No pages yet. Write up a topic in your own words to remember it better.</p>
                            <Button variant="outline" onClick={() => void add()}>Create your first page</Button>
                        </div>
                    ) : (
                        <>
                            <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={100}
                                placeholder="Search titles and text" aria-label="Search your notebook" />
                            {q ? (
                                <div aria-live="polite">
                                    {searchError ? <p className="text-sm text-destructive">{searchError}</p>
                                        : found?.q !== q ? <p className="text-sm text-muted-foreground">Searching…</p>
                                            : found.pages.length ? <PageCards title={`Results for "${q}"`} pages={found.pages} />
                                                : <p className="text-sm text-muted-foreground">No pages match "{q}".</p>}
                                </div>
                            ) : (
                                <>
                                    <PageCards title="Pinned" pages={pages.filter((p) => p.pinned)} />
                                    <PageCards title="Recent" pages={pages.filter((p) => !p.pinned).slice(0, RECENT)} />
                                    <section className="space-y-3">
                                        <h2 className="text-sm font-semibold text-muted-foreground">All pages</h2>
                                        <div className="rounded-xl border bg-card p-2"><PageTree pages={pages} onAdd={(id) => void add(id)} /></div>
                                    </section>
                                </>
                            )}
                        </>
                    )}
                </TabsContent>
                <TabsContent value="favorites">
                    <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}><FavoritesList /></Suspense>
                </TabsContent>
                <TabsContent value="trash"><Trash /></TabsContent>
            </Tabs>
        </main>
    )
}
