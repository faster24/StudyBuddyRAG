import type { ReactNode } from "react"

type IndexCardProps = {
    // Above the red rule: the card's topic, and anything to its right
    top: ReactNode
    question: ReactNode
    // Cards still waiting under this one; shown as edges, two at most
    under?: number
    // Below the question: the answer and actions
    children?: ReactNode
}

export default function IndexCard({ top, question, under = 0, children }: IndexCardProps) {
    return (
        <div className="index-card" data-under={Math.min(under, 2)}>
            <div className="index-card-top">{top}</div>
            <div className="index-card-question">{question}</div>
            {children ? <div className="space-y-5 p-5">{children}</div> : null}
        </div>
    )
}
