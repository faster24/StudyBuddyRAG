import { ArrowRightLeft, CalendarClock, ListChecks, School } from "lucide-react"
import { Link } from "react-router-dom"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { type BoardCard, cardDue, COLUMNS, isOverdue, notHandedIn } from "@/lib/tasks"
import { cn } from "@/lib/utils"
import type { BoardColumn } from "@/types/type.ts"

type Props = {
    card: BoardCard
    onMove: (column: BoardColumn) => void
    onDrag: (dragging: boolean) => void
}

export default function TaskCard({ card, onMove, onDrag }: Props) {
    const now = new Date()
    const due = cardDue(card, now)
    const steps = card.task?.checklist ?? []
    const handedIn = card.homework?.status === "done"
    return (
        <li draggable
            onDragStart={(e) => { e.dataTransfer.setData("text/plain", card.title); e.dataTransfer.effectAllowed = "move"; onDrag(true) }}
            onDragEnd={() => onDrag(false)}
            className="relative flex cursor-grab items-start gap-2 rounded-xl bg-card p-4 shadow-soft transition-shadow hover:shadow-md active:cursor-grabbing">
            <div className="min-w-0 flex-1 space-y-2">
                {/* A link, not a button: Firefox can't start a drag on a button. It covers the whole card */}
                <Link to={`?card=${encodeURIComponent(card.id)}`} draggable={false}
                      className={cn("block break-words font-medium after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring",
                          card.column === "done" && "text-muted-foreground")}>
                    {card.title}
                </Link>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    {card.homework ? <span className="flex min-w-0 items-center gap-1"><School className="size-4 shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">{card.homework.course}</span></span> : null}
                    {due ? <span className="flex items-center gap-1"><CalendarClock className="size-4 shrink-0" aria-hidden="true" /><span className="sr-only">Due </span>{due}</span> : null}
                    {steps.length ? <span className="flex items-center gap-1"><ListChecks className="size-4 shrink-0" aria-hidden="true" />{steps.filter((s) => s.done).length} of {steps.length}</span> : null}
                </div>
                {isOverdue(card, now.getTime()) ? <Badge variant="destructive">Overdue</Badge> : null}
                {handedIn ? <Badge variant="secondary">Handed in</Badge> : null}
                {notHandedIn(card) ? <p className="text-sm text-muted-foreground">Not handed in on Classroom</p> : null}
            </div>
            {handedIn ? null : (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" size="icon" className="relative z-10 -mr-2 -mt-2 size-10 shrink-0 text-muted-foreground" aria-label={`Move ${card.title}`} title="Move to">
                            <ArrowRightLeft aria-hidden="true" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Move to</DropdownMenuLabel>
                        {COLUMNS.filter((c) => c.key !== card.column).map((c) => <DropdownMenuItem key={c.key} onSelect={() => onMove(c.key)}>{c.label}</DropdownMenuItem>)}
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
        </li>
    )
}
