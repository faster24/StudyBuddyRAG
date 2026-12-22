import { lazy, Suspense, useRef, useState } from "react"
import DragHandle from "@tiptap/extension-drag-handle-react"
import type { JSONContent } from "@tiptap/core"
import { EditorContent, useEditor } from "@tiptap/react"
import { GripVertical } from "lucide-react"

import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import type { Favorite } from "@/types/type.ts"
import BlockMenuItems from "./BlockMenuItems"
import EditorToolbar from "./EditorToolbar"
import { extensions } from "./extensions"
import { insertFavorite } from "./insertFavorite"
import { PICK_FAVORITE_EVENT } from "./insertItems"
import "./editor.css"

const FavoritesList = lazy(() => import("./FavoritesList"))

type PageEditorProps = { content: JSONContent; editable: boolean; onChange: (content: JSONContent) => void }

export default function PageEditor({ content, editable, onChange }: PageEditorProps) {
    const [menuOpen, setMenuOpen] = useState(false)
    const [picking, setPicking] = useState(false)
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
            <Sheet open={picking} onOpenChange={setPicking}>
                <SheetContent className="w-full overflow-y-auto sm:max-w-md" aria-describedby={undefined}
                    onCloseAutoFocus={(event) => { event.preventDefault(); editor.view.focus() }}>
                    <SheetHeader className="mb-4"><SheetTitle>Insert a favorite</SheetTitle></SheetHeader>
                    <Suspense fallback={<Skeleton className="h-40 w-full" />}><FavoritesList onInsert={insert} /></Suspense>
                </SheetContent>
            </Sheet>
        </div>
    )
}
