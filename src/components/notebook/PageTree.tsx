import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { ChevronRight, FileText, Gem, Plus } from "lucide-react"

import { childrenByParent, MAX_LEVELS, pageTitle } from "@/lib/pageTree"
import { cn } from "@/lib/utils"
import type { NotebookPageSummary } from "@/types/type.ts"

type PageTreeProps = { pages: NotebookPageSummary[]; currentId?: string; onAdd: (parentId: string) => void; onNavigate?: () => void }

export default function PageTree({ pages, currentId, onAdd, onNavigate }: PageTreeProps) {
    const children = useMemo(() => childrenByParent(pages), [pages])
    const [closed, setClosed] = useState<Set<string>>(new Set())

    const toggle = (id: string) => setClosed((old) => {
        const next = new Set(old)
        if (!next.delete(id)) next.add(id)
        return next
    })

    const branch = (parentId: string, level: number) => (
        <ul className={cn("space-y-0.5", level > 1 && "ml-3 border-l pl-1")}>
            {(children.get(parentId) ?? []).map((page) => {
                const hasChildren = children.has(page.id)
                const open = !closed.has(page.id)
                return (
                    <li key={page.id}>
                        <div className={cn("group flex items-center rounded-md text-sm hover:bg-accent", page.id === currentId && "bg-accent font-medium")}>
                            {hasChildren ? (
                                <button type="button" onClick={() => toggle(page.id)} aria-expanded={open}
                                    aria-label={`${open ? "Hide" : "Show"} subpages of ${pageTitle(page)}`} className="p-1 text-muted-foreground">
                                    <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} />
                                </button>
                            ) : <span className="w-5.5 shrink-0" />}
                            <Link to={`/notebook/${page.id}`} onClick={onNavigate} aria-current={page.id === currentId ? "page" : undefined}
                                className="flex min-w-0 flex-1 items-center gap-2 py-1.5">
                                {page.icon ? <span aria-hidden="true">{page.icon}</span> : <FileText className="size-4 shrink-0 text-muted-foreground" />}
                                <span className="truncate">{pageTitle(page)}</span>
                                {page.obsidian ? <span title="Synced with Obsidian"><Gem className="size-3 shrink-0 text-muted-foreground" role="img" aria-label="Synced with Obsidian" /></span> : null}
                            </Link>
                            {level < MAX_LEVELS ? (
                                <button type="button" onClick={() => onAdd(page.id)} aria-label={`Add a subpage to ${pageTitle(page)}`}
                                    className="p-1.5 text-muted-foreground hover:text-foreground md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100">
                                    <Plus className="size-3.5" />
                                </button>
                            ) : null}
                        </div>
                        {hasChildren && open ? branch(page.id, level + 1) : null}
                    </li>
                )
            })}
        </ul>
    )

    return <nav aria-label="Notebook pages">{branch("", 1)}</nav>
}
