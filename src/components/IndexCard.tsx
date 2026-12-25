import type { ReactNode } from "react"

type IndexCardProps = {
    // The card's topic, and anything to its right
    top: ReactNode
    question: ReactNode
    // Cards still waiting under this one; shown as edges, two at most
    under?: number
    // Below the question: the answer and actions
    children?: ReactNode
}

export default function IndexCard({ top, question, under = 0, children }: IndexCardProps) {
    return (
        <div className="index-card space-y-6 rounded-2xl bg-card p-5 text-card-foreground shadow-soft sm:p-8" data-under={Math.min(under, 2)}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-muted-foreground [&>span:first-child]:rounded-full [&>span:first-child]:bg-tint-yellow [&>span:first-child]:px-3 [&>span:first-child]:py-1 [&>span:first-child]:font-semibold [&>span:first-child]:text-foreground">
                {top}
            </div>
            <div className="min-h-20 break-words text-xl font-semibold leading-snug sm:text-2xl sm:leading-snug">{question}</div>
            {children ? <div className="space-y-6">{children}</div> : null}
        </div>
    )
}
