import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { ChevronRight, FileText, Gem, Plus } from "lucide-react"

import { childrenByParent, MAX_LEVELS, pageTitle, pathTo, shortDate } from "@/lib/pageTree"
import { cn } from "@/lib/utils"
import type { NotebookPageSummary } from "@/types/type.ts"

type PageRowsProps = {
    // Pages by parent id, in the order to show them
    groups: Map<string, NotebookPageSummary[]>
    open: Set<string>
    onOpenChange: (open: Set<string>) => void
    onAdd: (parentId: string) => void
    currentId?: string
    onNavigate?: () => void
    // Given on the Notebook page, which has room for taller rows with a count and date
    details?: Map<string, { count: number; edited: string }>
}

export function PageRows({ groups, open, onOpenChange, onAdd, currentId, onNavigate, details }: PageRowsProps) {
    const toggle = (id: string) => {
        const next = new Set(open)
        if (!next.delete(id)) next.add(id)
        onOpenChange(next)
    }

    const branch = (parentId: string, level: number) => (
        <ul className={cn(!details && "space-y-0.5", !details && level > 1 && "ml-3 border-l pl-1")}>
            {(groups.get(parentId) ?? []).map((page) => {
                const hasChildren = groups.has(page.id)
                const isOpen = open.has(page.id)
                const inside = details?.get(page.id)
                return (
                    <li key={page.id}>
                        <div style={details ? { paddingLeft: `${(level - 1) * 1.25 + 0.25}rem` } : undefined}
                            className={cn("flex items-center text-sm hover:bg-accent", details ? "min-h-11 border-t pr-1" : "rounded-md", page.id === currentId && "bg-accent font-medium")}>
                            {hasChildren ? (
                                <button type="button" onClick={() => toggle(page.id)} aria-expanded={isOpen}
                                    aria-label={`${isOpen ? "Hide" : "Show"} subpages of ${pageTitle(page)}`}
                                    className={cn("shrink-0 rounded-md text-muted-foreground hover:text-foreground", details ? "flex size-10 items-center justify-center" : "p-1")}>
                                    <ChevronRight className={cn("transition-transform motion-reduce:transition-none", details ? "size-4" : "size-3.5", isOpen && "rotate-90")} />
                                </button>
                            ) : <span className={cn("shrink-0", details ? "w-10" : "w-5.5")} />}
                            <Link to={`/notebook/${page.id}`} onClick={onNavigate} aria-current={page.id === currentId ? "page" : undefined}
                                className={cn("flex min-w-0 flex-1 items-center gap-2", details ? "min-h-11" : "py-1.5")}>
                                {page.icon ? <span aria-hidden="true">{page.icon}</span> : <FileText className="size-4 shrink-0 text-muted-foreground" />}
                                <span className={cn("truncate", details && hasChildren && level === 1 && "font-medium")}>{pageTitle(page)}</span>
                                {page.obsidian ? <span title="Synced with Obsidian"><Gem className="size-3 shrink-0 text-muted-foreground" role="img" aria-label="Synced with Obsidian" /></span> : null}
                                {inside ? (
                                    <span className="ml-auto flex shrink-0 items-center gap-4 pl-2 text-xs tabular-nums text-muted-foreground">
                                        {inside.count ? <span>{inside.count} {inside.count === 1 ? "page" : "pages"}</span> : null}
                                        <span className="hidden w-14 text-right sm:block"><span className="sr-only">Edited </span>{shortDate(inside.edited)}</span>
                                    </span>
                                ) : null}
                            </Link>
                            {level < MAX_LEVELS ? (
                                <button type="button" onClick={() => onAdd(page.id)} aria-label={`Add a subpage to ${pageTitle(page)}`} title="Add a subpage"
                                    className={cn("shrink-0 rounded-md text-muted-foreground opacity-70 hover:text-foreground hover:opacity-100 focus-visible:opacity-100", details ? "ml-2 flex size-10 items-center justify-center" : "p-1.5")}>
                                    <Plus className="size-3.5" />
                                </button>
                            ) : details ? <span className="ml-2 w-10 shrink-0" /> : null}
                        </div>
                        {hasChildren && isOpen ? branch(page.id, level + 1) : null}
                    </li>
                )
            })}
        </ul>
    )

    return <nav aria-label="Notebook pages">{branch("", 1)}</nav>
}

type PageTreeProps = { pages: NotebookPageSummary[]; currentId: string; onAdd: (parentId: string) => void; onNavigate?: () => void }

/** The list beside a page. Starts with only the branches leading to that page open. */
export default function PageTree({ pages, currentId, onAdd, onNavigate }: PageTreeProps) {
    const groups = useMemo(() => childrenByParent(pages), [pages])
    const path = pathTo(pages, currentId)
    const [open, setOpen] = useState(() => new Set(path))
    const place = [currentId, ...path].join()
    const [shown, setShown] = useState(place)
    // Went to another page, or this one moved: open its branches too, and leave the rest as they are
    if (place !== shown) {
        setShown(place)
        setOpen(new Set([...open, ...path]))
    }
    return <PageRows groups={groups} open={open} onOpenChange={setOpen} currentId={currentId} onAdd={onAdd} onNavigate={onNavigate} />
}
