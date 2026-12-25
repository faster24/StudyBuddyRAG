import { ExternalLink } from "lucide-react"

import Attachments from "@/components/classroom/Attachments"
import { Badge } from "@/components/ui/badge"
import { dueLabel, safeLink } from "@/lib/classroom"
import type { Homework } from "@/types/type.ts"

/** One piece of homework. `details` adds the teacher's instructions and files. */
export default function HomeworkRow({ homework: h, details = false }: { homework: Homework; details?: boolean }) {
    const link = safeLink(h.link)
    return (
        <li className="space-y-2 py-3">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    {link ? (
                        <a href={link} target="_blank" rel="noopener noreferrer"
                           className="break-words rounded-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            {h.title} <ExternalLink className="inline size-3.5 text-muted-foreground" aria-hidden="true" />
                            <span className="sr-only"> (opens Google Classroom)</span>
                        </a>
                    ) : <p className="break-words font-medium">{h.title}</p>}
                    <p className="break-words text-sm text-muted-foreground">
                        {[h.course, h.due_at ? `Due ${dueLabel(h.due_at, new Date())}` : "No due date"].filter(Boolean).join(" · ")}
                    </p>
                </div>
                {h.status === "missing" ? <Badge variant="destructive" className="shrink-0">Missing</Badge>
                    : h.status === "done" ? <Badge variant="secondary" className="shrink-0">{h.late ? "Handed in late" : "Handed in"}</Badge> : null}
            </div>
            {details && (h.text || h.files.length) ? (
                <details className="text-sm">
                    <summary className="w-fit rounded-sm text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Instructions and files</summary>
                    <div className="mt-2 space-y-3">
                        {h.text ? <p className="max-w-prose whitespace-pre-wrap break-words">{h.text}</p> : null}
                        <Attachments files={h.files} />
                    </div>
                </details>
            ) : null}
        </li>
    )
}
