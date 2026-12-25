import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CLASSROOM_UPDATED_EVENT } from "@/lib/events"
import { type BoardCard, cardDue, dueSoon, isOverdue } from "@/lib/tasks"
import TaskService from "@/services/taskService"

/** Tasks and homework that need attention. Shows nothing when there are none. */
export default function DueSoon() {
    const [cards, setCards] = useState<BoardCard[]>([])

    useEffect(() => {
        let active = true
        const load = () => void TaskService.board().then((board) => active && setCards(dueSoon(board)), () => null)
        load()
        window.addEventListener(CLASSROOM_UPDATED_EVENT, load)
        return () => {
            active = false
            window.removeEventListener(CLASSROOM_UPDATED_EVENT, load)
        }
    }, [])

    if (!cards.length) return null
    const now = new Date()
    return (
        <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 space-y-0 pb-3">
                <CardTitle>Due soon</CardTitle>
                <Button asChild variant="ghost" size="sm"><Link to="/tasks">View all</Link></Button>
            </CardHeader>
            <CardContent>
                <ul className="divide-y">
                    {cards.map((card) => (
                        <li key={card.id}>
                            <Link to={`/tasks?card=${encodeURIComponent(card.id)}`}
                                  className="-mx-2 flex items-start justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                                <span className="min-w-0">
                                    <span className="block break-words font-medium">{card.title}</span>
                                    <span className="block break-words text-sm text-muted-foreground">{[card.homework?.course, cardDue(card, now)].filter(Boolean).join(" · ")}</span>
                                </span>
                                {isOverdue(card, now.getTime()) ? <Badge variant="destructive" className="shrink-0">Overdue</Badge> : null}
                            </Link>
                        </li>
                    ))}
                </ul>
            </CardContent>
        </Card>
    )
}
