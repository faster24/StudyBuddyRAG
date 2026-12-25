import { useMemo, useState } from "react"

import { PageRows } from "@/components/notebook/PageTree"
import { Button } from "@/components/ui/button"
import { childrenByParent, insideOf } from "@/lib/pageTree"
import type { NotebookPageSummary } from "@/types/type.ts"

const SORT_KEY = "notebook_sort"

function savedOpen(key: string): Set<string> {
    try {
        const ids: unknown = JSON.parse(localStorage.getItem(key) ?? "[]")
        return new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [])
    } catch {
        return new Set()
    }
}

/** Every page of a notebook, closed to its top level until the student opens a branch. Expects at least one page. */
export default function AllPages({ pages, onAdd }: { pages: NotebookPageSummary[]; onAdd: (parentId: string) => void }) {
    const openKey = `notebook_open:${pages[0].workspace_id}`
    const [open, setOpen] = useState(() => savedOpen(openKey))
    const [sort, setSort] = useState(() => localStorage.getItem(SORT_KEY) === "edited" ? "edited" : "name")

    const byName = useMemo(() => childrenByParent(pages), [pages])
    const details = useMemo(() => insideOf(byName), [byName])
    const groups = useMemo(() => {
        if (sort === "name") return byName
        const edited = (page: NotebookPageSummary) => details.get(page.id)?.edited ?? page.updated_at
        return new Map([...byName].map(([id, list]) => [id, [...list].sort((a, b) => edited(b).localeCompare(edited(a)))]))
    }, [byName, details, sort])

    const parents = [...byName.keys()].filter(Boolean)
    const allOpen = parents.every((id) => open.has(id))

    const change = (next: Set<string>) => {
        setOpen(next)
        // Without pages that are gone, so the list can't grow forever
        localStorage.setItem(openKey, JSON.stringify(parents.filter((id) => next.has(id))))
    }

    return (
        <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-muted-foreground">All pages <span className="font-normal">({pages.length})</span></h2>
                <div className="flex items-center gap-2">
                    <select value={sort} aria-label="Sort pages" className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        onChange={(event) => {
                            setSort(event.target.value)
                            localStorage.setItem(SORT_KEY, event.target.value)
                        }}>
                        <option value="name">Sort by name</option>
                        <option value="edited">Sort by last edited</option>
                    </select>
                    {parents.length ? <Button type="button" variant="outline" className="h-9" onClick={() => change(new Set(allOpen ? [] : parents))}>{allOpen ? "Close all" : "Open all"}</Button> : null}
                </div>
            </div>
            {/* The first row's top line sits under the box's own */}
            <div className="overflow-hidden rounded-xl border bg-card"><div className="-mt-px"><PageRows groups={groups} open={open} onOpenChange={change} onAdd={onAdd} details={details} /></div></div>
        </section>
    )
}
