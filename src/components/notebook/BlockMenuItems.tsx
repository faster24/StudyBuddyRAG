import type { Editor } from "@tiptap/core"
import { ArrowDown, ArrowUp, Copy, Replace, Sparkles, Trash2 } from "lucide-react"

import {
    DropdownMenuItem, DropdownMenuPortal, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu"
import AiMenuItems from "./AiMenuItems"
import { canTurnInto, deleteBlock, duplicateBlock, moveBlock, turnInto } from "./blockActions"
import { insertItems } from "./insertItems"

// Everything dragging can do and more, so no action needs a mouse
export default function BlockMenuItems({ editor, getPos }: { editor: Editor; getPos: () => number }) {
    return (
        <>
            <DropdownMenuItem onSelect={() => moveBlock(editor, getPos(), -1)}><ArrowUp className="size-4" /> Move up</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => moveBlock(editor, getPos(), 1)}><ArrowDown className="size-4" /> Move down</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => duplicateBlock(editor, getPos())}><Copy className="size-4" /> Duplicate</DropdownMenuItem>
            {canTurnInto(editor, getPos()) ? (
                <DropdownMenuSub>
                    <DropdownMenuSubTrigger className="gap-2"><Replace className="size-4" /> Turn into</DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                        <DropdownMenuSubContent>
                            {insertItems.filter((item) => item.turnInto).map((item) => (
                                <DropdownMenuItem key={item.title} onSelect={() => turnInto(editor, getPos(), item)}>
                                    <item.icon className="size-4" /> {item.title}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                </DropdownMenuSub>
            ) : null}
            <DropdownMenuSub>
                <DropdownMenuSubTrigger className="gap-2"><Sparkles className="size-4" /> AI</DropdownMenuSubTrigger>
                <DropdownMenuPortal>
                    <DropdownMenuSubContent><AiMenuItems editor={editor} getPos={getPos} /></DropdownMenuSubContent>
                </DropdownMenuPortal>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => deleteBlock(editor, getPos())}><Trash2 className="size-4" /> Delete</DropdownMenuItem>
        </>
    )
}
