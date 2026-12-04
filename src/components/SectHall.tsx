import { Link } from "react-router-dom"
import { CheckCircle2, Circle, Flame } from "@/lib/icons"

import CultivationBar from "@/components/CultivationBar"
import Disciple from "@/components/Disciple"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import type { Progress } from "@/types/type.ts"

export type StarterStep = { done: boolean; label: string; href: string }

type SectScrollProps = {
    progress: Progress | null
    error: boolean
    starter?: StarterStep[]
}

/** The "Sect scroll" beside the map: realm, streak, today's missions, and first steps for new disciples. */
export default function SectHall({ progress, error, starter = [] }: SectScrollProps) {
    if (error) {
        return null // The map still works without the game layer
    }
    if (!progress) {
        return <Skeleton className="h-[420px] rounded-xl" />
    }

    const { realm, streak, missions } = progress
    const showStarter = starter.some((step) => !step.done)
    return (
        <Card>
            <CardContent className="space-y-5 p-5">
                <div className="flex items-center gap-3">
                    <Disciple equipped={progress.equipped} className="size-20" />
                    <div className="min-w-0 space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-widest text-gold">Sect scroll</p>
                        <p className="font-display text-lg font-semibold leading-tight tracking-wide">
                            {realm.name}
                            <span className="block text-sm text-muted-foreground">{realm.stage} stage</span>
                        </p>
                    </div>
                </div>

                <div className="space-y-1.5">
                    <CultivationBar realm={realm} className="h-2" />
                    <p className="text-sm text-muted-foreground">
                        {realm.next_at === null
                            ? `${progress.xp} Qi · peak of cultivation`
                            : `${progress.xp} Qi · ${realm.next_at - progress.xp} to the next breakthrough`}
                    </p>
                    <p className="flex items-center gap-1 text-sm">
                        <Flame className="size-4 text-warning" aria-hidden="true" />
                        <span>
                            <b>{streak.current}</b>-day meditation
                            {streak.today_done ? "" : " · study today to keep it"}
                        </span>
                    </p>
                </div>

                <div className="ornament" aria-hidden="true" />

                <section aria-labelledby="missions-heading" className="space-y-2">
                    <h2 id="missions-heading" className="text-sm font-semibold">Today's sect missions</h2>
                    <ul className="space-y-2">
                        {missions.map((m) => (
                            <li key={m.key} className="rounded-lg border bg-muted/30 p-2.5 text-sm">
                                <div className="flex items-start gap-2">
                                    {m.done ? (
                                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Done" />
                                    ) : (
                                        <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Not done" />
                                    )}
                                    <span className={m.done ? "flex-1 text-muted-foreground line-through" : "flex-1"}>{m.title}</span>
                                    <span className="shrink-0 rounded-full bg-warning/15 px-2 text-xs font-semibold text-warning">+{m.xp}</span>
                                </div>
                                {!m.done && m.goal > 1 ? (
                                    <div className="mt-2 flex items-center gap-2 pl-6">
                                        <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                                            <div className="h-full bg-warning" style={{ width: `${(m.progress / m.goal) * 100}%` }} />
                                        </div>
                                        <span className="text-xs tabular-nums text-muted-foreground">{m.progress}/{m.goal}</span>
                                    </div>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                </section>

                {showStarter ? (
                    <section aria-labelledby="starter-heading" className="space-y-2">
                        <h2 id="starter-heading" className="text-sm font-semibold">First steps on the path</h2>
                        <ol className="space-y-1">
                            {starter.map((step) => (
                                <li key={step.label}>
                                    <Link
                                        to={step.href}
                                        className="flex items-center gap-2 rounded-lg p-2 text-sm transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                        {step.done ? (
                                            <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="Done" />
                                        ) : (
                                            <Circle className="size-4 shrink-0 text-muted-foreground" aria-label="To do" />
                                        )}
                                        <span className={cn(step.done && "text-muted-foreground line-through")}>{step.label}</span>
                                    </Link>
                                </li>
                            ))}
                        </ol>
                    </section>
                ) : null}
            </CardContent>
        </Card>
    )
}
