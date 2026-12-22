import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react"

import { cn } from "@/lib/utils"
import type { InsertItem } from "./insertItems"

export type SlashMenuHandle = { onKeyDown: (event: KeyboardEvent) => boolean }

type SlashMenuProps = { items: InsertItem[]; command: (item: InsertItem) => void; ref?: Ref<SlashMenuHandle> }

export default function SlashMenu({ items, command, ref }: SlashMenuProps) {
    const [index, setIndex] = useState(0)
    const active = useRef<HTMLButtonElement>(null)
    // The list shrinks while typing, so the old position may be past its end
    const selected = Math.min(index, Math.max(0, items.length - 1))

    useEffect(() => {
        // In braces: newer browsers return a promise here, which React would try to run as the cleanup
        active.current?.scrollIntoView({ block: "nearest" })
    }, [selected])

    useImperativeHandle(ref, () => ({
        onKeyDown: (event) => {
            if (!items.length) return false
            if (event.key === "ArrowDown") setIndex((selected + 1) % items.length)
            else if (event.key === "ArrowUp") setIndex((selected - 1 + items.length) % items.length)
            else if (event.key === "Enter" || event.key === "Tab") command(items[selected])
            else return false
            return true
        },
    }))

    return (
        <div role="listbox" aria-label="Insert a block" className="max-h-72 w-56 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-md">
            {items.length ? items.map((item, i) => (
                <button
                    key={item.title}
                    ref={i === selected ? active : undefined}
                    type="button"
                    role="option"
                    aria-selected={i === selected}
                    // Keep the cursor in the page
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setIndex(i)}
                    onClick={() => command(item)}
                    className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm", i === selected && "bg-accent text-accent-foreground")}
                >
                    <item.icon className="size-4 text-muted-foreground" />
                    {item.title}
                </button>
            )) : <p className="px-2 py-1.5 text-sm text-muted-foreground">No matching blocks</p>}
        </div>
    )
}
