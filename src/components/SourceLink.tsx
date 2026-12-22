import { Link } from "react-router-dom"

import { cn } from "@/lib/utils"

export type SourceLocation = {
    doc_id?: string | null
    filename?: string | null
    page?: number | null
    chunk_index?: number | null
}

// "Biology.pdf, p. 14". PDFs uploaded before page tracking have no page.
function sourceLabel(source: SourceLocation): string {
    const name = source.filename || "Your notes"
    if (source.page) return `${name}, p. ${source.page}`
    if (name.toLowerCase().endsWith(".pdf")) return `${name} (re-upload for page numbers)`
    return name
}

const sourceHref = (source: SourceLocation): string | null =>
    source.doc_id && source.chunk_index !== null && source.chunk_index !== undefined
        ? `/knowledge-base/${encodeURIComponent(source.doc_id)}?chunk=${source.chunk_index}`
        : null

// The source's name and page, with an "Open" link to the passage in the Knowledge Base
export default function SourceLink({ source, className }: { source: SourceLocation; className?: string }) {
    const href = sourceHref(source)
    return (
        <span className={cn("inline-flex flex-wrap items-baseline gap-x-2", className)}>
            <span className="font-medium text-foreground">{sourceLabel(source)}</span>
            {href ? (
                <Link to={href} className="text-primary hover:underline" aria-label={`Open ${sourceLabel(source)}`}>
                    Open
                </Link>
            ) : null}
        </span>
    )
}
