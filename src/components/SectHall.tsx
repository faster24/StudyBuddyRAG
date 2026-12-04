import { CheckCircle2, Circle, Flame } from "@/lib/icons"
import { motion, useReducedMotion } from "motion/react"

import CultivationBar from "@/components/CultivationBar"
import Disciple from "@/components/Disciple"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useProgress } from "@/hooks/useProgress"

/** Dashboard banner: the disciple, their realm, and today's three sect missions. */
export default function SectHall() {
    const { progress, error } = useProgress()
    const reduceMotion = useReducedMotion()

    if (error) {
        return null // The rest of the dashboard still works without the game layer
    }
    if (!progress) {
        return <Skeleton className="h-[188px] rounded-xl" />
    }

    const { realm, streak, missions } = progress
    return (
        <Card className="overflow-hidden">
            <CardContent className="grid gap-5 p-4 sm:p-5 md:grid-cols-[auto_1fr_1.3fr] md:items-center">
                <motion.div
                    className="mx-auto"
                    animate={reduceMotion ? undefined : { y: [0, -4, 0] }}
                    transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                >
                    <Disciple equipped={progress.equipped} className="size-28 sm:size-32" />
                </motion.div>

                <div className="space-y-2">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Sect Hall</p>
                    <p className="font-display text-xl font-semibold tracking-wide">
                        {realm.name} <span className="text-muted-foreground">· {realm.stage}</span>
                    </p>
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

                <div className="space-y-2">
                    <p className="text-sm font-semibold">Today's sect missions</p>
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
                </div>
            </CardContent>
        </Card>
    )
}
