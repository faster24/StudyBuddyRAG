import { useEffect, useRef, useState } from "react"
import { FastForward, Swords } from "@/lib/icons"
import { motion, useReducedMotion } from "motion/react"

import Disciple, { type Expression, Rival, type RivalKey } from "@/components/Disciple"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { celebrate } from "@/lib/progress"
import { cn } from "@/lib/utils"
import type { Equipped, QuizAttemptResponse, QuizDifficulty } from "@/types/type.ts"

const RIVALS: Record<QuizDifficulty, { key: RivalKey; name: string; title: string; move: string }> = {
    easy: { key: "brat", name: "Brat Lu", title: "Outer Sect Brat", move: "Clumsy Fist" },
    medium: { key: "elder", name: "Elder Wei", title: "Inner Sect Elder", move: "Palm" },
    hard: { key: "cult-master", name: "Master Yan", title: "Demonic Cult Master", move: "Heart Sutra" },
}
const VICTORY_PERCENT = 70
const REPLAY_MS = 3200 // whole replay; each strike gets an equal share, capped below

function HpBar({ label, value, tone }: { label: string; value: number; tone: "primary" | "destructive" }) {
    return (
        <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}
                 className="h-2.5 overflow-hidden rounded-full bg-muted">
                <motion.div
                    className={cn("h-full rounded-full", tone === "primary" ? "bg-primary" : "bg-destructive")}
                    animate={{ width: `${value}%` }}
                    transition={{ duration: 0.3 }}
                />
            </div>
        </div>
    )
}

type DuelArenaProps = {
    difficulty: QuizDifficulty
    topic: string
    equipped?: Partial<Equipped>
    result: QuizAttemptResponse | null
}

/** Quiz as a duel: the rival waits while you answer, then a short replay plays your answers as strikes. */
export default function DuelArena({ difficulty, topic, equipped, result }: DuelArenaProps) {
    const reduceMotion = useReducedMotion()
    const rival = RIVALS[difficulty] ?? RIVALS.medium
    const strikes = result?.results ?? []
    const [step, setStep] = useState(() => (reduceMotion ? strikes.length : 0))
    const celebrated = useRef(false)
    const done = result !== null && step >= strikes.length

    useEffect(() => {
        if (!result || done) {
            return
        }
        const perStrike = Math.min(450, REPLAY_MS / Math.max(1, strikes.length))
        const timer = window.setTimeout(() => setStep((s) => s + 1), perStrike)
        return () => window.clearTimeout(timer)
    }, [result, done, step, strikes.length])

    useEffect(() => {
        // Rewards are announced after the replay, so the toasts don't spoil the outcome
        if (done && !celebrated.current) {
            celebrated.current = true
            celebrate(result?.progress)
        }
    }, [done, result])

    const played = strikes.slice(0, step)
    const hits = played.filter((r) => r.is_correct).length
    const misses = played.length - hits
    const total = Math.max(1, strikes.length)
    const last = played[played.length - 1]
    const victory = result !== null && result.percentage >= VICTORY_PERCENT

    let expression: Expression = "idle"
    if (done) {
        expression = victory ? "victory" : "hurt"
    } else if (last) {
        expression = last.is_correct ? "happy" : "hurt"
    }

    const technique = `${rival.name}'s ${topic} ${rival.move}`
    const gained = result?.progress?.xp_gained ?? 0
    const loot = result?.progress?.badges ?? []

    return (
        <Card className="overflow-hidden border-primary/30">
            <CardContent className="space-y-4 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                    <p className="flex items-center gap-2 text-sm font-semibold">
                        <Swords className="size-4 text-primary" aria-hidden="true" />
                        Duel: {technique}
                    </p>
                    {result && !done ? (
                        <Button type="button" variant="ghost" size="sm" onClick={() => setStep(strikes.length)}>
                            <FastForward className="size-4" />
                            Skip
                        </Button>
                    ) : null}
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2 sm:gap-6">
                    <div className="space-y-2">
                        <motion.div
                            key={`d-${step}`}
                            animate={!reduceMotion && last?.is_correct && !done ? { x: [0, 28, 0] } : undefined}
                            transition={{ duration: 0.3 }}
                        >
                            <Disciple equipped={equipped} expression={expression} showFrame={false} className="mx-auto size-24 sm:size-36" />
                        </motion.div>
                        <HpBar label="Your focus" value={100 - (misses / total) * 100} tone="primary" />
                    </div>

                    <p className="pb-8 text-lg font-bold text-muted-foreground" aria-hidden="true">VS</p>

                    <div className="space-y-2">
                        <motion.div
                            key={`r-${step}`}
                            animate={!reduceMotion && last?.is_correct && !done ? { x: [0, -10, 10, -6, 0] } : undefined}
                            transition={{ duration: 0.35 }}
                        >
                            <Rival rival={rival.key} label={`${rival.name}, ${rival.title}`} className="mx-auto size-24 sm:size-36" />
                        </motion.div>
                        <HpBar label={`${rival.name} · ${rival.title}`} value={100 - (hits / total) * 100} tone="destructive" />
                    </div>
                </div>

                <div aria-live="polite" className="min-h-6 text-center">
                    {!result ? (
                        <p className="text-sm text-muted-foreground">Answer every question, then strike. 70% or more wins the duel.</p>
                    ) : done ? (
                        <motion.div
                            initial={reduceMotion ? false : { scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="space-y-1"
                        >
                            <p className={cn("font-display text-2xl font-bold tracking-wide", victory ? "text-success" : "text-destructive")}>
                                {victory ? "Victory!" : "Defeat"}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {result.score}/{result.total} strikes landed
                                {gained > 0 ? ` · +${gained} Qi` : " · no new Qi (beat your best to earn more)"}
                                {loot.length > 0 ? ` · loot: ${loot.map((b) => b.name).join(", ")}` : ""}
                            </p>
                        </motion.div>
                    ) : (
                        <p className="text-sm font-medium">
                            Strike {step} of {strikes.length}: {last?.is_correct ? "hit!" : "parried"}
                        </p>
                    )}
                </div>
            </CardContent>
        </Card>
    )
}
