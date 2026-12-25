import { Paperclip } from "lucide-react"

import { safeLink } from "@/lib/classroom"
import type { ClassroomFile } from "@/types/type.ts"

export default function Attachments({ files }: { files: ClassroomFile[] }) {
    if (!files.length) return null
    return (
        <ul className="space-y-1 text-sm">
            {files.map((file, i) => {
                const link = safeLink(file.link)
                return (
                    <li key={i} className="flex min-w-0 items-start gap-2">
                        <Paperclip className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        {link ? <a href={link} target="_blank" rel="noopener noreferrer" className="min-w-0 break-words text-primary underline-offset-4 hover:underline">{file.title}</a>
                            : <span className="min-w-0 break-words">{file.title}</span>}
                    </li>
                )
            })}
        </ul>
    )
}
