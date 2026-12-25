import { lazy, Suspense, useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import DragHandle from "@tiptap/extension-drag-handle-react"
import type { JSONContent } from "@tiptap/core"
import { EditorContent, useEditor } from "@tiptap/react"
import { GripVertical } from "lucide-react"
import { toast } from "sonner"

import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { getErrorMessage } from "@/lib/errors"
import FlashcardService from "@/services/flashcardService"
import NotebookAiService from "@/services/notebookAiService"
import QuizService from "@/services/quizService"
import type { AiThread, Favorite } from "@/types/type.ts"
import { ASK_AI_EVENT, needsInput, startBody, type AiRequest } from "./askAi"
import BlockMenuItems from "./BlockMenuItems"
import EditorToolbar from "./EditorToolbar"
import { extensions } from "./extensions"
import { insertBlocks } from "./insertBlocks"
import { insertFavorite } from "./insertFavorite"
import { PICK_FAVORITE_EVENT } from "./insertItems"
import { MAKE_STUDY_EVENT, type StudyRequest } from "./study"
import type { StudyOptions } from "./StudyPanel"
import "./editor.css"

const AiPanel = lazy(() => import("./AiPanel"))
const FavoritesList = lazy(() => import("./FavoritesList"))
const StudyPanel = lazy(() => import("./StudyPanel"))

type PageEditorProps = {
    pageId: string; title: string; canAddSubpage: boolean; content: JSONContent; editable: boolean; onChange: (content: JSONContent) => void
}

// The menu that opened a panel takes focus back as it closes, which would leave it on the panel's Close button
const focusField = (event: Event) => {
    const field = (event.currentTarget as HTMLElement).querySelector<HTMLElement>("input, textarea")
    if (!field) return
    event.preventDefault()
    field.focus()
}

export default function PageEditor({ pageId, title, canAddSubpage, content, editable, onChange }: PageEditorProps) {
    const navigate = useNavigate()
    const [menuOpen, setMenuOpen] = useState(false)
    const [picking, setPicking] = useState(false)
    const [ai, setAi] = useState<{ key: number; request: AiRequest; pending: Promise<AiThread> | null } | null>(null)
    const [aiOpen, setAiOpen] = useState(false)
    const [study, setStudy] = useState<{ key: number; request: StudyRequest } | null>(null)
    const [studyOpen, setStudyOpen] = useState(false)
    const [making, setMaking] = useState(false)
    const [studyError, setStudyError] = useState<string | null>(null)
    const busy = useRef(false)
    const hovered = useRef(-1)
    const editor = useEditor({
        extensions,
        content,
        editable,
        onUpdate: ({ editor: e }) => onChange(e.getJSON()),
        editorProps: {
            attributes: { "aria-label": "Page content", class: "notebook-content" },
            handleDOMEvents: {
                [PICK_FAVORITE_EVENT]: () => {
                    setPicking(true)
                    return true
                },
                [MAKE_STUDY_EVENT]: (_view: unknown, event: Event) => {
                    if (busy.current) {
                        toast.info("Still making the last one. Try again when it's done.")
                        return true
                    }
                    const request = (event as CustomEvent<StudyRequest>).detail
                    setStudy((last) => ({ key: (last?.key ?? 0) + 1, request }))
                    setStudyError(null)
                    setStudyOpen(true)
                    return true
                },
                [ASK_AI_EVENT]: (_view: unknown, event: Event) => {
                    const request = (event as CustomEvent<AiRequest>).detail
                    const { view, target } = request
                    const pending = view === "threads" || needsInput(view) ? null : NotebookAiService.start(pageId, startBody(view, target))
                    pending?.catch(() => {}) // the panel shows it
                    setAi((last) => ({ key: (last?.key ?? 0) + 1, request, pending }))
                    setAiOpen(true)
                    return true
                },
            },
            // Plain clicks place the cursor; Ctrl/Cmd+click follows a link
            handleClick: (_view, _pos, event) => {
                const link = (event.target as HTMLElement).closest<HTMLAnchorElement>("a[target=_blank]")
                if (!link || !(event.ctrlKey || event.metaKey)) return false
                window.open(link.href, "_blank", "noopener,noreferrer")
                return true
            },
        },
    })

    // Whether the panel is there to show an error by the time one arrives
    const studyShown = useRef(false)
    useEffect(() => {
        studyShown.current = studyOpen
        return () => {
            studyShown.current = false
        }
    }, [studyOpen])

    const toggleMenu = (open: boolean) => {
        setMenuOpen(open)
        // Hold the handle still while its menu is open
        editor.view.dispatch(editor.state.tr.setMeta("lockDragHandle", open))
    }

    const insert = (favorite: Favorite) => {
        if (!picking) return // a second press while the panel slides away
        insertFavorite(editor, favorite)
        setPicking(false)
    }

    const make = async ({ kind, text, belowId }: StudyRequest, { topic, count, difficulty, mode }: StudyOptions) => {
        if (busy.current) return // a second press would use up another of today's few
        const quiz = kind === "quiz"
        // By character, so an emoji at the end isn't cut in half
        const about = [...(topic || title.trim() || text.split("\n")[0])].slice(0, quiz ? 200 : 100).join("")
        try {
            busy.current = true
            setMaking(true)
            setStudyError(null)
            const block = quiz
                ? { type: "quizBlock", attrs: { quizId: (await QuizService.generate({ topic: about, difficulty, num_questions: count, text })).id } }
                : { type: "flashcardsBlock", attrs: { cardIds: (await FlashcardService.generate({ genre: about, mode, text })).cards.map((c) => c.card_id) } }
            if (editor.isDestroyed) {
                toast.success(quiz ? "Your quiz is ready in My Quizzes" : "Your flashcards are ready in Flashcards", {
                    description: "The page was closed before they could be added.", action: { label: "Open", onClick: () => void navigate(quiz ? "/my-quizzes" : "/review") },
                })
                return
            }
            insertBlocks(editor, [block], belowId)
            setStudyOpen(false)
            toast.success(quiz ? "Quiz added to the page" : "Flashcards added to the page")
        } catch (err) {
            const message = getErrorMessage(err, quiz ? "The quiz couldn't be made. Please try again." : "The flashcards couldn't be made. Please try again.")
            setStudyError(message)
            if (!studyShown.current) toast.error(message)
        } finally {
            busy.current = false
            setMaking(false)
        }
    }

    return (
        <div>
            {editable ? <EditorToolbar editor={editor} /> : null}
            {editable ? (
                <DragHandle editor={editor} nested className="z-10 hidden md:block" onNodeChange={({ pos }) => { hovered.current = pos }}>
                    <DropdownMenu open={menuOpen} onOpenChange={toggleMenu}>
                        <DropdownMenuTrigger
                            asChild
                            // Radix opens on press and cancels it, so no drag could start. Hide the press from it
                            onPointerDownCapture={(event) => event.stopPropagation()}
                            onClick={() => toggleMenu(true)}
                        >
                            {/* Not a <button>: Firefox won't start a drag from inside one */}
                            <div
                                role="button"
                                tabIndex={-1}
                                aria-label="Move or change this block"
                                title="Drag to move, click for more"
                                className="flex h-6 w-5 cursor-grab items-center justify-center rounded text-muted-foreground hover:bg-accent"
                            >
                                <GripVertical className="size-4" />
                            </div>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" onCloseAutoFocus={(event) => { event.preventDefault(); editor.view.focus() }}>
                            {menuOpen ? <BlockMenuItems editor={editor} getPos={() => hovered.current} /> : null}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </DragHandle>
            ) : null}
            <EditorContent editor={editor} />
            <Sheet open={aiOpen} onOpenChange={setAiOpen}>
                <SheetContent className="w-full overflow-y-auto sm:max-w-lg" aria-describedby={undefined}
                    onOpenAutoFocus={focusField} onCloseAutoFocus={(event) => { event.preventDefault(); editor.view.focus() }}>
                    <SheetHeader className="mb-4"><SheetTitle>AI</SheetTitle></SheetHeader>
                    <Suspense fallback={<Skeleton className="h-40 w-full" />}>
                        {ai ? <AiPanel key={ai.key} editor={editor} pageId={pageId} canAddSubpage={canAddSubpage} request={ai.request} pending={ai.pending} onClose={() => setAiOpen(false)} /> : null}
                    </Suspense>
                </SheetContent>
            </Sheet>
            <Sheet open={studyOpen} onOpenChange={setStudyOpen}>
                <SheetContent className="w-full overflow-y-auto sm:max-w-md" aria-describedby={undefined}
                    onOpenAutoFocus={focusField} onCloseAutoFocus={(event) => { event.preventDefault(); editor.view.focus() }}>
                    <SheetHeader className="mb-4"><SheetTitle>{study?.request.kind === "flashcards" ? "Make flashcards" : "Make a quiz"}</SheetTitle></SheetHeader>
                    <Suspense fallback={<Skeleton className="h-40 w-full" />}>
                        {study ? <StudyPanel key={study.key} request={study.request} making={making} error={studyError} onMake={(options) => void make(study.request, options)} /> : null}
                    </Suspense>
                </SheetContent>
            </Sheet>
            <Sheet open={picking} onOpenChange={setPicking}>
                <SheetContent className="w-full overflow-y-auto sm:max-w-md" aria-describedby={undefined}
                    onOpenAutoFocus={focusField} onCloseAutoFocus={(event) => { event.preventDefault(); editor.view.focus() }}>
                    <SheetHeader className="mb-4"><SheetTitle>Insert a favorite</SheetTitle></SheetHeader>
                    <Suspense fallback={<Skeleton className="h-40 w-full" />}><FavoritesList onInsert={insert} /></Suspense>
                </SheetContent>
            </Sheet>
        </div>
    )
}
