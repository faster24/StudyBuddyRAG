import type { ChatSource } from "@/types/type.ts"

export type SourceLocation = {
    doc_id?: string | null
    filename?: string | null
    page?: number | null
    chunk_index?: number | null
}

// "Biology.pdf, p. 14". PDFs uploaded before page tracking have no page.
export function sourceLabel(source: SourceLocation): string {
    const name = source.filename || "Your notes"
    if (source.page) return `${name}, p. ${source.page}`
    if (name.toLowerCase().endsWith(".pdf")) return `${name} (re-upload for page numbers)`
    return name
}

// A source that isn't one of the student's documents, such as the exam question bank
export const describeSource = (source: ChatSource): string =>
    source.subject === "Your notes"
        ? `Your notes · ${source.topic_path.join(", ")}`
        : [source.subject, ...source.topic_path.filter((part) => part !== source.subject)].join(" › ")
