import { Link } from "react-router-dom"

import { sourceLabel, type SourceLocation } from "@/lib/sources"
import { cn } from "@/lib/utils"

const sourceHref = (source: SourceLocation): string | null =>
    // A note synced from Obsidian is a notebook page
    source.doc_id?.startsWith("page_") ? `/notebook/${encodeURIComponent(source.doc_id)}` : source.doc_id && source.chunk_index !== null && source.chunk_index !== undefined
        ? `/knowledge-base/${encodeURIComponent(source.doc_id)}?chunk=${source.chunk_index}`
        : null

// The source's name and page, with an "Open" link to the passage in the Knowledge Base, or to the notebook page
export default function SourceLink({ source, available = true, label = sourceLabel(source), className }: {
    source: SourceLocation; available?: boolean; label?: string; className?: string
}) {
    const href = available ? sourceHref(source) : null
    return (
        <span className={cn("inline-flex flex-wrap items-baseline gap-x-2", className)}>
            <span className="font-medium text-foreground">{label}</span>
            {href ? (
                <Link to={href} className="text-primary hover:underline" aria-label={`Open ${label}`}>
                    Open
                </Link>
            ) : null}
            {available ? null : <span className="text-muted-foreground">(source no longer available)</span>}
        </span>
    )
}
