import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

type PageHeaderProps = {
    title: string
    description?: ReactNode
    actions?: ReactNode
    className?: string
}

// One heading structure for every page: h1, supporting text, optional actions
export default function PageHeader({ title, description, actions, className }: PageHeaderProps) {
    return (
        <header className={cn("flex flex-wrap items-start justify-between gap-4", className)}>
            <div className="min-w-0 flex-1 basis-72 space-y-1">
                <h1 className="break-words text-3xl font-bold">{title}</h1>
                {description ? <p className="max-w-prose text-pretty text-muted-foreground">{description}</p> : null}
            </div>
            {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
        </header>
    )
}
