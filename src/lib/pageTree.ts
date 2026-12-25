// Page tree helpers. No "@/" imports, so tests/pageTree.test.ts can run them in plain Node.
type Page = { id: string; parent_id: string | null; title: string }

// Matches MAX_LEVELS in the backend, which has the final say
export const MAX_LEVELS = 5

export const pageTitle = (page: { title: string }): string => page.title || "Untitled"

export const shortDate = (value: string) => new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" })

/** Pages by parent id ("" for the top level), sorted by title. A page whose parent is missing counts as top level. */
export function childrenByParent<T extends Page>(pages: T[]): Map<string, T[]> {
    const ids = new Set(pages.map((p) => p.id))
    const groups = new Map<string, T[]>()
    for (const page of [...pages].sort((a, b) => pageTitle(a).localeCompare(pageTitle(b), undefined, { numeric: true }))) {
        const parent = page.parent_id && ids.has(page.parent_id) ? page.parent_id : ""
        groups.set(parent, [...(groups.get(parent) ?? []), page])
    }
    return groups
}

/** Pages this one can move under, with their level: not itself, not its subpages, and nothing that would go too deep. */
export function possibleParents<T extends Page>(pages: T[], pageId: string): { page: T; level: number }[] {
    const children = childrenByParent(pages)
    const height = (id: string): number => 1 + Math.max(0, ...(children.get(id) ?? []).map((c) => height(c.id)))
    const needed = height(pageId)
    const walk = (id: string, level: number): { page: T; level: number }[] =>
        (children.get(id) ?? []).flatMap((page) =>
            page.id === pageId || level + needed > MAX_LEVELS ? [] : [{ page, level }, ...walk(page.id, level + 1)])
    return walk("", 1)
}

/** How deep a page sits: 1 for the top level. */
export function levelOf(pages: Page[], pageId: string): number {
    const byId = new Map(pages.map((p) => [p.id, p]))
    let level = 0
    for (let page = byId.get(pageId); page && level <= pages.length; page = byId.get(page.parent_id ?? "")) level++
    return level
}

/** The pages above this one, nearest first. */
export function pathTo(pages: Page[], pageId: string): string[] {
    const byId = new Map(pages.map((p) => [p.id, p]))
    const path: string[] = []
    for (let page = byId.get(byId.get(pageId)?.parent_id ?? ""); page && !path.includes(page.id); page = byId.get(page.parent_id ?? "")) path.push(page.id)
    return path
}

/** For each page: how many pages are inside it, at any level, and the newest edit among them and itself. */
export function insideOf<T extends Page & { updated_at: string }>(children: Map<string, T[]>): Map<string, { count: number; edited: string }> {
    const found = new Map<string, { count: number; edited: string }>()
    const visit = (page: T): { count: number; edited: string } => {
        const all = { count: 0, edited: page.updated_at }
        for (const child of children.get(page.id) ?? []) {
            const { count, edited } = visit(child)
            all.count += count + 1
            if (edited > all.edited) all.edited = edited
        }
        found.set(page.id, all)
        return all
    }
    for (const page of children.get("") ?? []) visit(page)
    return found
}
