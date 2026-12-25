import { useEffect, useRef, useState, type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import type { Editor, JSONContent } from "@tiptap/core"
import { closeHistory } from "@tiptap/pm/history"
import { ArrowLeft, Check, FilePlus2, ListChecks, MessageCircle, Plus, RefreshCw, Send, Trash2, X } from "lucide-react"
import { toast } from "sonner"

import SourceLink from "@/components/SourceLink"
import UsageLeft from "@/components/UsageLeft"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { blocksToMarkdown } from "@/lib/blocksToMarkdown"
import { confirm } from "@/lib/dialogs"
import { getErrorMessage } from "@/lib/errors"
import { markdownToBlocks } from "@/lib/markdownToBlocks"
import { sourceLabel } from "@/lib/sources"
import NotebookAiService, { type FollowUp, type StartThread } from "@/services/notebookAiService"
import NotebookService from "@/services/notebookService"
import type { AiAction, AiMessage, AiSource, AiThread, AiThreadSummary } from "@/types/type.ts"
import AiText from "./AiText"
import { applySuggestion, findBlocks } from "./aiTarget"
import { actionLabels, needsInput, startBody, type AiRequest } from "./askAi"
import { extensions } from "./extensions"
import FavoritesList from "./FavoritesList"
import { insertBlocks, sourceNoteBlock } from "./insertBlocks"
import { makeStudy } from "./study"

const MAX_FAVORITES = 5
const LANGUAGE_KEY = "notebook_language"

const aiSourceLabel = (source: AiSource, i: number) => `[${i + 1}] ${source.label ?? sourceLabel(source)}`

const replyBlocks = (message: AiMessage): JSONContent[] => [
    ...markdownToBlocks(message.content, extensions),
    ...(message.sources.length ? [sourceNoteBlock(message.sources.map((s, i) => ({
        label: aiSourceLabel(s, i), doc_id: s.doc_id ?? null, page: s.page ?? null, chunk_index: s.chunk_index ?? null,
    })))] : []),
]

function ThreadList({ editor, pageId, onOpen }: { editor: Editor; pageId: string; onOpen: (id: string) => void }) {
    const [threads, setThreads] = useState<AiThreadSummary[] | null>(null)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        let active = true
        NotebookAiService.list(pageId).then(
            (list) => active && setThreads(list),
            (err) => active && setError(getErrorMessage(err, "Conversations couldn't be loaded.")),
        )
        return () => {
            active = false
        }
    }, [pageId])

    const remove = async (id: string) => {
        if (!(await confirm({ title: "Delete this conversation?", description: "This can't be undone.", action: "Delete conversation", destructive: true }))) return
        try {
            await NotebookAiService.remove(id)
            setThreads((list) => list?.filter((t) => t.id !== id) ?? null)
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't delete it. Please try again."))
        }
    }

    if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>
    if (!threads) return <Skeleton className="h-40 w-full" />
    if (!threads.length) return <p className="text-sm text-muted-foreground">No conversations on this page yet. Put the cursor in some text and choose an action from the AI menu.</p>
    return (
        <ul aria-label="Conversations" className="space-y-2">
            {threads.map((thread) => (
                <li key={thread.id} className="flex items-start gap-1 rounded-lg border p-1">
                    <button type="button" className="min-w-0 flex-1 rounded-md p-2 text-left text-sm hover:bg-accent" onClick={() => onOpen(thread.id)}>
                        <span className="font-medium">{actionLabels[thread.action]}</span>
                        <span className="line-clamp-2 break-words text-muted-foreground">{thread.about}</span>
                        <span className="text-xs text-muted-foreground">
                            {new Date(thread.updated_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                            {thread.block_id && !findBlocks(editor.state.doc, [thread.block_id]) ? " · Block deleted" : ""}
                        </span>
                    </button>
                    <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Delete conversation: ${actionLabels[thread.action]}`} onClick={() => void remove(thread.id)}><Trash2 className="size-4" /></Button>
                </li>
            ))}
        </ul>
    )
}

/** What the student has to fill in before AI is asked. */
function Compose({ action, waiting, onSubmit }: { action: AiAction; waiting: boolean; onSubmit: (extra: Partial<StartThread>) => void }) {
    const [text, setText] = useState(() => (action === "translate" ? localStorage.getItem(LANGUAGE_KEY) ?? "" : ""))
    const [favorites, setFavorites] = useState<string[]>([])
    const value = text.trim()

    const submit = (event: FormEvent) => {
        event.preventDefault()
        if (!value || waiting) return
        if (action === "translate") localStorage.setItem(LANGUAGE_KEY, value)
        onSubmit(action === "translate" ? { language: value } : { message: value, favorite_ids: favorites })
    }

    return (
        <form onSubmit={submit} className="space-y-3">
            <Label htmlFor="ai-request">{action === "translate" ? "Translate into" : action === "write" ? "What should AI write?" : "Your question"}</Label>
            {action === "translate"
                ? <Input id="ai-request" autoFocus value={text} maxLength={40} placeholder="A language, such as English" onChange={(e) => setText(e.target.value)} />
                : <Textarea id="ai-request" autoFocus rows={4} value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} />}
            {action === "write" ? (
                <details className="rounded-lg border p-3">
                    <summary className="cursor-pointer text-sm">Use favorites as sources ({favorites.length} of {MAX_FAVORITES})</summary>
                    <div className="mt-3">
                        <FavoritesList picked={favorites} onPick={(id) => setFavorites((ids) => (
                            ids.includes(id) ? ids.filter((x) => x !== id) : ids.length < MAX_FAVORITES ? [...ids, id] : ids
                        ))} />
                    </div>
                </details>
            ) : null}
            <Button type="submit" disabled={!value || waiting}><Send className="size-4" /> {action === "ask" ? "Ask" : action === "write" ? "Write" : "Translate"}</Button>
        </form>
    )
}

type MessageProps = {
    message: AiMessage; editor: Editor; waiting: boolean; onAccept: () => void; onDismiss: () => void; onDiscuss: () => void
    onAgain: (() => void) | null; onInsert: () => void; onSubpage: (() => void) | null
}

function Message({ message, editor, waiting, onAccept, onDismiss, onDiscuss, onAgain, onInsert, onSubpage }: MessageProps) {
    const { suggestion } = message
    if (message.role === "user") {
        return <li className="ml-8 whitespace-pre-wrap break-words rounded-xl bg-primary px-3 py-2 text-sm text-primary-foreground">{message.content}</li>
    }
    if (suggestion) {
        const open = suggestion.status === "open"
        const fresh = open && applySuggestion(editor.state, suggestion, message.content, extensions) !== null
        return (
            <li className="space-y-3 rounded-xl border p-3 text-sm">
                <section aria-label="Current text" className="rounded-md bg-muted/60 p-2 text-muted-foreground"><p className="mb-1 text-xs font-medium">Before</p><AiText>{suggestion.original}</AiText></section>
                <section aria-label="Suggested text" className="rounded-md border border-primary/40 p-2"><p className="mb-1 text-xs font-medium">After</p><AiText>{message.content}</AiText></section>
                {!open ? <p className="text-xs text-muted-foreground">{suggestion.status === "accepted" ? "Accepted" : "Dismissed"}</p> : (
                    <>
                        {fresh ? null : (
                            <p role="alert" className="text-xs text-destructive">
                                {onAgain ? "This text has changed since, so the suggestion can't be used." : "This text is no longer on the page."}
                            </p>
                        )}
                        <div className="flex flex-wrap gap-2">
                            {fresh ? <Button size="sm" disabled={waiting} onClick={onAccept}><Check className="size-4" /> Accept</Button>
                                : onAgain ? <Button size="sm" disabled={waiting} onClick={onAgain}><RefreshCw className="size-4" /> Suggest again</Button> : null}
                            <Button size="sm" variant="outline" disabled={waiting} onClick={onDismiss}><X className="size-4" /> Dismiss</Button>
                            <Button size="sm" variant="ghost" disabled={waiting} onClick={onDiscuss}><MessageCircle className="size-4" /> Discuss</Button>
                        </div>
                    </>
                )}
            </li>
        )
    }
    return (
        <li className="space-y-2 rounded-xl border p-3 text-sm">
            <AiText>{message.content}</AiText>
            {message.sources.length ? (
                <ul aria-label="Sources" className="space-y-1 border-t pt-2 text-xs text-muted-foreground">
                    {message.sources.map((source, i) => <li key={i}><SourceLink source={source} label={aiSourceLabel(source, i)} /></li>)}
                </ul>
            ) : null}
            <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={onInsert}><Plus className="size-4" /> Insert below</Button>
                <Button size="sm" variant="ghost" disabled={!onSubpage} title={onSubpage ? undefined : "Pages can't be nested any deeper"} onClick={() => onSubpage?.()}><FilePlus2 className="size-4" /> Save as subpage</Button>
            </div>
        </li>
    )
}

type AiPanelProps = {
    editor: Editor; pageId: string; canAddSubpage: boolean; request: AiRequest
    // Already asked when the action was chosen, so rendering twice can't ask twice
    pending: Promise<AiThread> | null
    onClose: () => void
}

export default function AiPanel({ editor, pageId, canAddSubpage, request, pending, onClose }: AiPanelProps) {
    const navigate = useNavigate()
    const [view, setView] = useState<AiRequest["view"] | "thread">(request.view)
    const [thread, setThread] = useState<AiThread | null>(null)
    const [waiting, setWaiting] = useState(pending !== null)
    const [error, setError] = useState<string | null>(null)
    const [draft, setDraft] = useState("")
    // Counts requests, so a slow answer can't replace a conversation opened since
    const turn = useRef(0)
    const input = useRef<HTMLTextAreaElement>(null)
    const end = useRef<HTMLDivElement>(null)
    const failed = (err: unknown) => setError(getErrorMessage(err, "AI couldn't answer. Please try again."))

    useEffect(() => {
        if (!pending) return
        let active = true
        const current = () => active && turn.current === 0
        pending.then((t) => current() && setThread(t), (err) => current() && failed(err)).finally(() => current() && setWaiting(false))
        return () => {
            active = false
        }
    }, [pending])

    const messageCount = thread?.messages.length ?? 0
    useEffect(() => {
        // In braces: newer browsers return a promise here, which React would try to run as the cleanup
        end.current?.scrollIntoView({ block: "end" })
    }, [messageCount, waiting])

    const run = async (work: () => Promise<AiThread>) => {
        const mine = ++turn.current
        try {
            setWaiting(true)
            setError(null)
            const answer = await work()
            if (mine === turn.current) setThread(answer)
            return true
        } catch (err) {
            if (mine === turn.current) failed(err)
            return false
        } finally {
            if (mine === turn.current) setWaiting(false)
        }
    }

    const start = (action: AiAction, extra: Partial<StartThread> = {}) => void run(() => NotebookAiService.start(pageId, { ...startBody(action, request.target), ...extra }))

    const send = async (id: string, body: FollowUp) => {
        // Cleared only once it's answered, so a failure doesn't lose what was typed
        if (await run(() => NotebookAiService.send(id, body))) setDraft("")
    }

    // The latest suggestion's text as it is on the page now
    const latest = thread?.messages.filter((m) => m.suggestion).at(-1)?.suggestion
    const now = latest ? findBlocks(editor.state.doc, latest.block_ids) ?? findBlocks(editor.state.doc, latest.block_ids.slice(0, 1)) : null
    const suggestAgain = thread && now ? () => {
        const nodes = now.nodes.map((n) => n.toJSON())
        void send(thread.id, { suggest: true, message: draft.trim(), selected: blocksToMarkdown(nodes, extensions), block_ids: now.nodes.map((n) => String(n.attrs.id)) })
    } : null

    const setStatus = (message: AiMessage, status: "accepted" | "dismissed") => {
        if (!thread || !message.suggestion) return
        const suggestion = { ...message.suggestion, status }
        setThread({ ...thread, messages: thread.messages.map((m) => (m.id === message.id ? { ...m, suggestion } : m)) })
        // Only a label in the history: the page itself saves separately
        NotebookAiService.setStatus(thread.id, message.id, status).catch(() => {})
    }

    const accept = (message: AiMessage) => {
        const change = message.suggestion && applySuggestion(editor.state, message.suggestion, message.content, extensions)
        if (!change) return
        editor.view.dispatch(closeHistory(change.scrollIntoView()))
        setStatus(message, "accepted")
        onClose()
    }

    const saveSubpage = async (message: AiMessage) => {
        if (!thread) return
        try {
            const title = `${actionLabels[thread.action]}: ${thread.about.replace(/[#*$`\n]+/g, " ").trim()}`.slice(0, 80)
            const page = await NotebookService.create({ title, content: { type: "doc", content: replyBlocks(message) }, parent_id: pageId })
            toast.success("Saved as a subpage", { action: { label: "Open", onClick: () => void navigate(`/notebook/${page.id}`) } })
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't save the subpage. Please try again."))
        }
    }

    const open = (id: string) => {
        setView("thread")
        setDraft("")
        void run(() => NotebookAiService.get(id))
    }
    const listing = view === "threads"

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
                {listing ? <span /> : (
                    <Button variant="ghost" size="sm" className="-ml-2" onClick={() => { setThread(null); setError(null); setView("threads") }}><ArrowLeft className="size-4" /> Conversations</Button>
                )}
                <UsageLeft task="notebook" />
            </div>
            {listing ? <ThreadList key={thread?.id} editor={editor} pageId={pageId} onOpen={open} /> : (
                <>
                    {thread || view === "thread" ? null : (
                        <>
                            {request.target ? <p className="line-clamp-3 whitespace-pre-wrap break-words border-l-2 pl-3 text-sm text-muted-foreground">{request.target.focus || request.target.selected}</p> : null}
                            {needsInput(view) ? <Compose action={view} waiting={waiting} onSubmit={(extra) => start(view, extra)} />
                                : error ? <Button variant="outline" size="sm" onClick={() => start(view)}><RefreshCw className="size-4" /> Try again</Button> : null}
                        </>
                    )}
                    {thread ? (
                        <ol aria-label="Conversation" className="space-y-3">
                            {thread.messages.map((message) => (
                                <Message key={message.id} message={message} editor={editor} waiting={waiting}
                                    onAccept={() => accept(message)} onDismiss={() => setStatus(message, "dismissed")} onDiscuss={() => input.current?.focus()} onAgain={suggestAgain}
                                    onInsert={() => { insertBlocks(editor, replyBlocks(message), thread.block_id); onClose() }}
                                    onSubpage={canAddSubpage ? () => void saveSubpage(message) : null} />
                            ))}
                        </ol>
                    ) : null}
                    {waiting ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Spinner className="size-4" /> Working… this can take a minute. You can close this; the answer will be in Conversations.</p> : null}
                    {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : null}
                    {thread ? (
                        <form className="space-y-2" onSubmit={(event) => {
                            event.preventDefault()
                            if (draft.trim() && !waiting) void send(thread.id, { message: draft.trim() })
                        }}>
                            <Textarea ref={input} rows={2} value={draft} maxLength={4000} aria-label="Message" placeholder={thread.action === "quiz" ? "Your answers, or a question" : "Ask a follow-up"} onChange={(e) => setDraft(e.target.value)} />
                            <div className="flex flex-wrap gap-2">
                                <Button type="submit" size="sm" disabled={!draft.trim() || waiting}><Send className="size-4" /> Send</Button>
                                {thread.action === "quiz" ? (
                                    <Button type="button" size="sm" variant="outline" onClick={() => { onClose(); makeStudy(editor, { kind: "quiz", text: thread.text, belowId: thread.block_id }) }}><ListChecks className="size-4" /> Make a quiz</Button>
                                ) : null}
                                {suggestAgain ? <Button type="button" size="sm" variant="outline" disabled={waiting} onClick={suggestAgain}><RefreshCw className="size-4" /> New suggestion</Button> : null}
                            </div>
                        </form>
                    ) : null}
                    <div ref={end} />
                </>
            )}
        </div>
    )
}
