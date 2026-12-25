import type { ComponentType } from "react"
import type { Editor } from "@tiptap/core"
import { useEditorState } from "@tiptap/react"
import { Bold, ChevronDown, Code, Italic, Link, Plus, Redo2, Sparkles, Undo2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { askText } from "@/lib/dialogs"
import { cn } from "@/lib/utils"
import AiMenuItems from "./AiMenuItems"
import { currentBlock } from "./blockActions"
import BlockMenuItems from "./BlockMenuItems"
import { insertItems } from "./insertItems"

function ToolButton({ label, icon: Icon, active, disabled, onClick }: {
    label: string; icon: ComponentType<{ className?: string }>; active?: boolean; disabled?: boolean; onClick: () => void
}) {
    return (
        <Button type="button" variant="ghost" size="icon" title={label} aria-label={label} aria-pressed={active} disabled={disabled}
            className={cn("size-8", active && "bg-accent text-accent-foreground")}
            // Keep the text selection the button is about to act on
            onMouseDown={(event) => event.preventDefault()} onClick={onClick}>
            <Icon className="size-4" />
        </Button>
    )
}

// Always reachable by touch and keyboard, where the hover handle isn't
export default function EditorToolbar({ editor }: { editor: Editor }) {
    const state = useEditorState({
        editor,
        selector: ({ editor: e }) => ({
            bold: e.isActive("bold"), italic: e.isActive("italic"), code: e.isActive("code"), link: e.isActive("link"),
            undo: e.can().undo(), redo: e.can().redo(),
        }),
    })

    const editLink = async () => {
        const current = (editor.getAttributes("link").href as string | undefined) ?? ""
        const typed = await askText({
            title: current ? "Edit link" : "Add a link", description: current ? "Leave it empty to remove the link." : undefined,
            label: "Link address", value: current, optional: current !== "", action: current ? "Save link" : "Add link",
        })
        if (typed === null) return
        const chain = editor.chain().focus().extendMarkRange("link")
        if (!typed.trim()) {
            chain.unsetLink().run()
            return
        }
        const href = /^[a-z][a-z0-9+.-]*:/i.test(typed.trim()) ? typed.trim() : `https://${typed.trim()}`
        const done = editor.state.selection.empty && !state.link
            ? /^https?:\/\//i.test(href) && editor.chain().focus().insertContent({ type: "text", text: typed.trim(), marks: [{ type: "link", attrs: { href } }] }).run()
            : chain.setLink({ href }).run()
        if (!done) toast.error("Only web addresses (http or https) can be linked.")
    }

    const backToPage = (event: Event) => {
        event.preventDefault()
        // Not commands.focus(): it waits a frame, and keys pressed before then would be lost
        editor.view.focus()
    }

    return (
        <div role="toolbar" aria-label="Formatting" className="sticky top-16 z-10 flex flex-wrap items-center gap-0.5 border-b bg-background/95 py-1.5 backdrop-blur">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 px-2"><Plus className="size-4" /> Insert</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto" onCloseAutoFocus={backToPage}>
                    {insertItems.map((item) => (
                        <DropdownMenuItem key={item.title} onSelect={() => item.run(editor.chain().focus()).run()}>
                            <item.icon className="size-4" /> {item.title}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 px-2">Block <ChevronDown className="size-4" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" onCloseAutoFocus={backToPage}>
                    <BlockMenuItems editor={editor} getPos={() => currentBlock(editor)} />
                </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 px-2"><Sparkles className="size-4" /> AI</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" onCloseAutoFocus={backToPage}>
                    <AiMenuItems editor={editor} />
                </DropdownMenuContent>
            </DropdownMenu>
            <ToolButton label="Bold" icon={Bold} active={state.bold} onClick={() => editor.chain().focus().toggleBold().run()} />
            <ToolButton label="Italic" icon={Italic} active={state.italic} onClick={() => editor.chain().focus().toggleItalic().run()} />
            <ToolButton label="Inline code" icon={Code} active={state.code} onClick={() => editor.chain().focus().toggleCode().run()} />
            <ToolButton label="Link" icon={Link} active={state.link} onClick={() => void editLink()} />
            <ToolButton label="Undo" icon={Undo2} disabled={!state.undo} onClick={() => editor.chain().focus().undo().run()} />
            <ToolButton label="Redo" icon={Redo2} disabled={!state.redo} onClick={() => editor.chain().focus().redo().run()} />
        </div>
    )
}
