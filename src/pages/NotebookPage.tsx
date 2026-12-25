import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { AxiosError } from "axios"
import { Link, useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, FilePlus2, FolderInput, ImageIcon, MoreHorizontal, PanelLeft, Pin, PinOff, Plus, SmilePlus, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { covers, icons } from "@/components/notebook/covers"
import { prepareContent } from "@/components/notebook/extensions"
import PageEditor from "@/components/notebook/PageEditor"
import PageTree from "@/components/notebook/PageTree"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuSeparator, DropdownMenuSub,
    DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { useNotebookPages } from "@/hooks/use-notebook-pages"
import { confirm } from "@/lib/dialogs"
import { getErrorMessage } from "@/lib/errors"
import { NOTEBOOK_UPDATED_EVENT } from "@/lib/events"
import { openPage, PageSaver, type PageBody, type SaverDeps, type SaveState } from "@/lib/pageSaver"
import { levelOf, MAX_LEVELS, pageTitle, possibleParents } from "@/lib/pageTree"
import { cn } from "@/lib/utils"
import NotebookService from "@/services/notebookService"
import type { NotebookPage as Page, NotebookPageSummary } from "@/types/type.ts"

const MAX_TITLE = 200

// Tells this tab's drafts from another tab's; survives a reload
const tabId = (): string => {
    const id = sessionStorage.getItem("notebook_tab") ?? Math.random().toString(36).slice(2)
    sessionStorage.setItem("notebook_tab", id)
    return id
}

const saverDeps = (): SaverDeps => ({
    save: NotebookService.saveContent,
    load: NotebookService.get,
    storage: localStorage,
    tab: tabId(),
    statusOf: (error) => (error as AxiosError | undefined)?.response?.status,
    messageOf: (error) => getErrorMessage(error, "Couldn't reach StudyBuddy."),
})

const failed = (err: unknown) => toast.error(getErrorMessage(err, "That didn't work. Please try again."))

function SaveLabel({ state }: { state: SaveState }) {
    const text = { saved: "Saved", dirty: "Unsaved changes", saving: "Saving…", failed: "Not saved", conflict: "Not saved" }[state.status]
    return (
        <span aria-live="polite" className={cn("text-xs", state.status === "failed" || state.status === "conflict" ? "font-medium text-destructive" : "text-muted-foreground")}>
            {text}
        </span>
    )
}

type Opened = { page: Page; draft: PageBody | null; conflict: boolean }

function EditablePage({ opened, meta, pages, onAdd, onReload }: {
    opened: Opened; meta: NotebookPageSummary; pages: NotebookPageSummary[]; onAdd: (parentId: string) => void; onReload: () => void
}) {
    const navigate = useNavigate()
    const { page, draft, conflict } = opened
    const start = draft ?? page
    const content = useMemo(() => prepareContent(start.content), [start])
    const readable = content !== null
    const editable = readable && !page.read_only_reason
    const [title, setTitle] = useState(start.title)
    const [state, setState] = useState<SaveState>({ status: "saved", error: null, backupOff: false })
    const [copying, setCopying] = useState(false)
    const saver = useRef<PageSaver | null>(null)
    const body = useRef<PageBody>({ title: start.title, content: content ?? start.content })

    useEffect(() => {
        // Never save a page we can't fully read: the unread parts would be lost
        if (!readable) return
        const current = new PageSaver(page.id, page.version, saverDeps(), setState)
        saver.current = current
        if (draft && conflict) current.startInConflict(draft)
        else if (draft) current.change(draft)

        const keepDraft = () => current.writeDraft()
        const saveNow = () => void current.flush()
        const onHide = () => { if (document.visibilityState === "hidden") saveNow() }
        const warn = (event: BeforeUnloadEvent) => { if (current.unsaved) event.preventDefault() }
        window.addEventListener("pagehide", keepDraft)
        window.addEventListener("online", saveNow)
        window.addEventListener("beforeunload", warn)
        document.addEventListener("visibilitychange", onHide)
        return () => {
            window.removeEventListener("pagehide", keepDraft)
            window.removeEventListener("online", saveNow)
            window.removeEventListener("beforeunload", warn)
            document.removeEventListener("visibilitychange", onHide)
            current.close()
        }
    }, [page, draft, conflict, readable])

    // The tree shows titles, so refresh it once a new title is saved
    const treeTitle = useRef(page.title)
    useEffect(() => {
        if (state.status === "saved" && treeTitle.current !== body.current.title) {
            treeTitle.current = body.current.title
            window.dispatchEvent(new Event(NOTEBOOK_UPDATED_EVENT))
        }
    }, [state.status])

    const change = (next: Partial<PageBody>) => {
        body.current = { ...body.current, ...next }
        saver.current?.change(body.current)
    }

    const update = (changes: Parameters<typeof NotebookService.update>[1]) => NotebookService.update(page.id, changes).catch(failed)

    const trash = async () => {
        try {
            await saver.current?.flush()
            if (saver.current?.unsaved && !(await confirm({
                title: "Move this page to Trash anyway?", description: "Your latest changes aren't saved.", action: "Move to Trash", destructive: true,
            }))) return
            await NotebookService.trash(page.id)
            toast.success(`Moved ${pageTitle(body.current)} to Trash`)
            navigate("/notebook")
        } catch (err) {
            failed(err)
        }
    }

    const keepMine = async () => {
        try {
            setCopying(true)
            const copy = await NotebookService.create({
                title: `${pageTitle(body.current).slice(0, MAX_TITLE - 10)} (my copy)`,
                content: body.current.content,
                parent_id: meta.parent_id,
            })
            // Only now is it safe to let go of the unsaved version
            saver.current?.discard()
            navigate(`/notebook/${copy.id}`)
        } catch (err) {
            failed(err)
            setCopying(false)
        }
    }

    const loadNewer = async () => {
        if (!(await confirm({
            title: "Load the newer version?", description: "Your unsaved changes on this page will be lost.", action: "Load newer version", destructive: true,
        }))) return
        saver.current?.discard()
        onReload()
    }

    const parents = possibleParents(pages, page.id)

    return (
        <article className="min-w-0 flex-1">
            {meta.cover && covers[meta.cover] ? <div aria-hidden="true" className={cn("mb-4 h-28 rounded-xl", covers[meta.cover])} /> : null}

            <div className="flex items-center gap-2">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-11 text-2xl" aria-label="Change icon">
                            {meta.icon ?? <SmilePlus className="size-5 text-muted-foreground" />}
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                        <div className="grid grid-cols-6">
                            {icons.map((icon) => (
                                <DropdownMenuItem key={icon} className="justify-center text-lg" onSelect={() => void update({ icon })}>{icon}</DropdownMenuItem>
                            ))}
                        </div>
                        {meta.icon ? <DropdownMenuItem onSelect={() => void update({ icon: null })}>Remove icon</DropdownMenuItem> : null}
                    </DropdownMenuContent>
                </DropdownMenu>
                <div className="ml-auto flex items-center gap-1">
                    {editable ? <SaveLabel state={state} /> : null}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label="Page options"><MoreHorizontal className="size-5" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => void update({ pinned: !meta.pinned })}>
                                {meta.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />} {meta.pinned ? "Unpin" : "Pin"}
                            </DropdownMenuItem>
                            {levelOf(pages, page.id) < MAX_LEVELS ? (
                                <DropdownMenuItem onSelect={() => onAdd(page.id)}><FilePlus2 className="size-4" /> Add subpage</DropdownMenuItem>
                            ) : null}
                            <DropdownMenuSub>
                                <DropdownMenuSubTrigger className="gap-2"><FolderInput className="size-4" /> Move to</DropdownMenuSubTrigger>
                                <DropdownMenuPortal>
                                    <DropdownMenuSubContent className="max-h-80 max-w-64 overflow-y-auto">
                                        <DropdownMenuItem disabled={!meta.parent_id} onSelect={() => void update({ parent_id: null })}>Top level</DropdownMenuItem>
                                        {parents.map(({ page: parent, level }) => (
                                            <DropdownMenuItem key={parent.id} disabled={parent.id === meta.parent_id} onSelect={() => void update({ parent_id: parent.id })}>
                                                <span className="truncate" style={{ paddingLeft: `${(level - 1) * 0.75}rem` }}>{parent.icon} {pageTitle(parent)}</span>
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuSubContent>
                                </DropdownMenuPortal>
                            </DropdownMenuSub>
                            <DropdownMenuSub>
                                <DropdownMenuSubTrigger className="gap-2"><ImageIcon className="size-4" /> Cover</DropdownMenuSubTrigger>
                                <DropdownMenuPortal>
                                    <DropdownMenuSubContent>
                                        <DropdownMenuItem onSelect={() => void update({ cover: null })}>No cover</DropdownMenuItem>
                                        {Object.entries(covers).map(([name, style]) => (
                                            <DropdownMenuItem key={name} onSelect={() => void update({ cover: name })}>
                                                <span aria-hidden="true" className={cn("h-5 w-10 rounded", style)} /> <span className="capitalize">{name}</span>
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuSubContent>
                                </DropdownMenuPortal>
                            </DropdownMenuSub>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => void trash()}><Trash2 className="size-4" /> Move to Trash</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>

            <div className="space-y-3 py-2">
                {!readable ? (
                    <Alert variant="destructive">
                        <AlertTitle>This page is read-only</AlertTitle>
                        <AlertDescription>Part of it was made with a different version of StudyBuddy and can't be shown here. Editing is off so nothing is lost. Try reloading.</AlertDescription>
                    </Alert>
                ) : null}
                {readable && page.read_only_reason ? (
                    <Alert>
                        <AlertTitle>Edit this page in Obsidian</AlertTitle>
                        <AlertDescription>{page.read_only_reason} Saving it here would lose that, so it's read-only. Changes you make in Obsidian still show up.</AlertDescription>
                    </Alert>
                ) : null}
                {state.status === "conflict" ? (
                    <Alert variant="destructive">
                        <AlertTitle>This page was changed somewhere else</AlertTitle>
                        <AlertDescription className="space-y-3">
                            <p>You're looking at your version, which isn't saved to the page. Choose what to keep.</p>
                            <div className="flex flex-wrap gap-2">
                                <Button size="sm" disabled={copying} onClick={() => void keepMine()}>Keep mine as a new page</Button>
                                <Button size="sm" variant="outline" disabled={copying} onClick={() => void loadNewer()}>Load the newer version</Button>
                            </div>
                        </AlertDescription>
                    </Alert>
                ) : null}
                {state.status === "failed" ? (
                    <Alert variant="destructive">
                        <AlertTitle>Your latest changes aren't saved</AlertTitle>
                        <AlertDescription className="space-y-2">
                            <p>{state.error} {state.backupOff ? "Keep this tab open, or copy your text somewhere safe." : "They're kept in this browser for now."}</p>
                            <Button size="sm" variant="outline" onClick={() => void saver.current?.flush()}>Try again</Button>
                        </AlertDescription>
                    </Alert>
                ) : null}
            </div>

            <input
                value={title}
                readOnly={!editable}
                maxLength={MAX_TITLE}
                onChange={(event) => {
                    setTitle(event.target.value)
                    change({ title: event.target.value })
                }}
                placeholder="Untitled"
                aria-label="Page title"
                className="w-full bg-transparent pb-2 text-3xl font-bold outline-none placeholder:text-muted-foreground/60 md:pl-7"
            />
            <PageEditor pageId={page.id} title={title} canAddSubpage={levelOf(pages, page.id) < MAX_LEVELS} content={content ?? (start.content as object)} editable={editable} onChange={(next) => change({ content: next })} />
        </article>
    )
}

export default function NotebookPage() {
    const { pageId = "" } = useParams()
    const navigate = useNavigate()
    const { pages, error: listError } = useNotebookPages()
    const [reloads, setReloads] = useState(0)
    const [loaded, setLoaded] = useState<{ key: string; opened?: Opened; error?: string } | null>(null)
    const [treeOpen, setTreeOpen] = useState(false)
    const key = `${pageId}:${reloads}`
    const reload = useCallback(() => setReloads((n) => n + 1), [])

    useEffect(() => {
        let active = true
        openPage(pageId, NotebookService.get, localStorage).then(
            (opened) => active && setLoaded({ key, opened }),
            (err) => active && setLoaded({ key, error: getErrorMessage(err, "This page couldn't be loaded.") }),
        )
        return () => {
            active = false
        }
    }, [pageId, key])

    const add = async (parentId?: string) => {
        try {
            const page = await NotebookService.create({ parent_id: parentId })
            setTreeOpen(false)
            navigate(`/notebook/${page.id}`)
        } catch (err) {
            failed(err)
        }
    }

    const restore = async () => {
        try {
            await NotebookService.restore(pageId)
            reload()
        } catch (err) {
            failed(err)
        }
    }

    const opened = loaded?.key === key ? loaded.opened : undefined
    const error = (loaded?.key === key ? loaded.error : undefined) ?? (pages ? undefined : listError)
    // The list may be a moment behind for a page made just now, so trust the page's own workspace too
    const meta = opened && pages ? pages.find((p) => p.id === pageId) ?? (pages.some((p) => p.workspace_id === opened.page.workspace_id) ? opened.page : undefined) : undefined

    const tree = pages ? (
        <div className="space-y-2">
            <Button variant="outline" size="sm" className="w-full" onClick={() => void add()}><Plus className="size-4" /> New page</Button>
            <PageTree pages={pages} currentId={pageId} onAdd={(id) => void add(id)} onNavigate={() => setTreeOpen(false)} />
        </div>
    ) : <Skeleton className="h-48 w-full" />

    return (
        <main className="mx-auto w-full max-w-6xl space-y-3">
            <div className="flex items-center gap-2">
                <Button asChild variant="ghost" size="sm"><Link to="/notebook"><ArrowLeft className="size-4" /> Notebook</Link></Button>
                <Sheet open={treeOpen} onOpenChange={setTreeOpen}>
                    <SheetTrigger asChild>
                        <Button variant="outline" size="sm" className="ml-auto lg:hidden"><PanelLeft className="size-4" /> Pages</Button>
                    </SheetTrigger>
                    <SheetContent side="left" className="overflow-y-auto" aria-describedby={undefined}>
                        <SheetHeader className="mb-4"><SheetTitle>Pages</SheetTitle></SheetHeader>
                        {tree}
                    </SheetContent>
                </Sheet>
            </div>
            <div className="flex gap-8">
                <aside className="hidden w-60 shrink-0 lg:block">{tree}</aside>
                {error ? (
                    <Alert variant="destructive" className="h-fit">
                        <AlertTitle>Can't open this page</AlertTitle>
                        <AlertDescription className="space-y-2">
                            <p>{error}</p>
                            <Button size="sm" variant="outline" onClick={reload}>Try again</Button>
                        </AlertDescription>
                    </Alert>
                ) : !opened || !pages ? (
                    <Skeleton className="h-96 flex-1 rounded-xl" />
                ) : opened.page.deleted_at ? (
                    <Alert className="h-fit">
                        <AlertTitle>{pageTitle(opened.page)} is in Trash</AlertTitle>
                        <AlertDescription className="space-y-2">
                            <p>Restore it to read or edit it.</p>
                            <Button size="sm" onClick={() => void restore()}>Restore page</Button>
                        </AlertDescription>
                    </Alert>
                ) : !meta ? (
                    <Alert className="h-fit">
                        <AlertTitle>This page is in another workspace</AlertTitle>
                        <AlertDescription>Switch to its workspace to open it, or go back to this workspace's notebook.</AlertDescription>
                    </Alert>
                ) : (
                    <EditablePage key={key} opened={opened} meta={meta} pages={pages} onAdd={(id) => void add(id)} onReload={reload} />
                )}
            </div>
        </main>
    )
}
