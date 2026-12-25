import { lazy, Suspense, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { CheckCircle2, Circle, Flame } from "lucide-react"

import DueSoon from "@/components/classroom/DueSoon"
import IndexCard from "@/components/IndexCard"
import PageHeader from "@/components/PageHeader"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { navItems } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import AuthService from "@/services/authService"
import DocumentService from "@/services/documentService"
import FlashcardService from "@/services/flashcardService"
import ProgressService from "@/services/progressService"
import QuizService from "@/services/quizService"
import type { DocumentMetadata, Flashcard, QuizSummary, StudyGoal, StudyProgress, User } from "@/types/type.ts"

// Loaded on demand, so the overview does not wait for the markdown + KaTeX bundle
const Markdown = lazy(() => import("@/components/Markdown"))

type OverviewData = {
    user: User | null
    documents: DocumentMetadata[] | null
    quizzes: QuizSummary[] | null
    flashcardTotal: number | null
    dueTotal: number | null
    dueCard: Flashcard | null
    progress: StudyProgress | null
}

// The backend still names its goals after the old game, so say them plainly here
const GOALS: Record<string, string> = {
    win_duel: "Score 70% or more on a quiz",
    meditate_10: "Review 10 cards",
    two_topics: "Study 2 different topics",
    perfect_duel: "Score 100% on a quiz",
    new_manual: "Make a new quiz or flashcards",
    keep_streak: "Study something today",
}

const quickActionHrefs = ["/chat", "/generate-questions", "/flashcards", "/knowledge-base"]
const quickActions = navItems.filter((item) => quickActionHrefs.includes(item.href))

const greeting = (): string => {
    const hour = new Date().getHours()
    if (hour < 12) return "Good morning"
    if (hour < 18) return "Good afternoon"
    return "Good evening"
}

const valueOf = <T,>(result: PromiseSettledResult<T>): T | null => (result.status === "fulfilled" ? result.value : null)

function Streak({ current, today_done }: StudyProgress["streak"]) {
    return (
        <p className="flex items-center gap-3 rounded-xl bg-card px-4 py-2.5 shadow-soft">
            <Flame className={cn("size-6 shrink-0", today_done ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
            <span className="leading-tight">
                <span className="block font-bold">{current > 0 ? `${current}-day streak` : "Start a streak"}</span>
                <span className="text-sm text-muted-foreground">
                    {today_done ? "Done for today" : current > 0 ? "Study today to keep it" : "Study today for day one"}
                </span>
            </span>
        </p>
    )
}

function Goals({ goals }: { goals: StudyGoal[] }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Today&rsquo;s goals</CardTitle>
            </CardHeader>
            <CardContent>
                <ul className="space-y-5">
                    {goals.map(({ key, title, goal, progress, done }) => {
                        const label = GOALS[key] ?? title
                        return (
                            <li key={key} className="space-y-2">
                                <div className="flex items-start justify-between gap-3">
                                    <span className="font-medium">{label}</span>
                                    {done ? (
                                        <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Done" />
                                    ) : (
                                        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{progress} of {goal}</span>
                                    )}
                                </div>
                                <Progress label={label} value={done ? goal : progress} max={goal} />
                            </li>
                        )
                    })}
                </ul>
            </CardContent>
        </Card>
    )
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
    return (
        <div className="flex items-baseline justify-between gap-4 py-3">
            <dt>
                {label}
                {hint ? <span className="block text-sm text-muted-foreground">{hint}</span> : null}
            </dt>
            <dd className="text-xl font-bold tabular-nums">{value}</dd>
        </div>
    )
}

function TodayCard({ card, dueTotal, hasCards }: { card: Flashcard | null; dueTotal: number | null; hasCards: boolean }) {
    if (card && dueTotal) {
        return (
            <IndexCard
                under={dueTotal - 1}
                top={<><span>{card.concept_tags[0] ?? "Flashcard"}</span><span>Due today</span></>}
                question={
                    <Suspense fallback={<p>{card.question}</p>}>
                        <Markdown className="space-y-0">{card.question}</Markdown>
                    </Suspense>
                }
            >
                <Button asChild size="lg">
                    <Link to="/review">Review {dueTotal} {dueTotal === 1 ? "card" : "cards"}</Link>
                </Button>
            </IndexCard>
        )
    }
    // null means the request failed, which is not the same as nothing due
    const failed = dueTotal === null
    return (
        <IndexCard
            top={<span>Today</span>}
            question={failed ? "Your review cards didn't load." : hasCards ? "Nothing due today." : "Your first flashcards go here."}
        >
            <Button asChild size="lg">
                <Link to={failed ? "/review" : "/flashcards"}>{failed ? "Open Flashcards" : "Make flashcards"}</Link>
            </Button>
        </IndexCard>
    )
}

export default function Dashboard() {
    const [data, setData] = useState<OverviewData | null>(null)

    useEffect(() => {
        let active = true
        // Each source loads independently so one failing request doesn't blank the page
        void Promise.allSettled([
            AuthService.getCurrentUser(),
            DocumentService.list(),
            QuizService.list(),
            FlashcardService.list({ limit: 1 }),
            FlashcardService.due(1),
            ProgressService.get(),
        ]).then(([user, documents, quizzes, flashcards, due, progress]) => {
            if (!active) {
                return
            }
            setData({
                user: valueOf(user),
                documents: valueOf(documents)?.documents ?? null,
                quizzes: valueOf(quizzes)?.quizzes ?? null,
                flashcardTotal: valueOf(flashcards)?.total ?? null,
                dueTotal: valueOf(due)?.due_total ?? null,
                dueCard: valueOf(due)?.cards[0] ?? null,
                progress: valueOf(progress),
            })
        })
        return () => {
            active = false
        }
    }, [])

    const readyDocuments = data?.documents?.filter((doc) => doc.status === "completed").length
    const attemptedQuizzes = data?.quizzes?.filter((quiz) => quiz.best_score !== null && quiz.best_score !== undefined) ?? []
    const averageBest = attemptedQuizzes.length
        ? Math.round(attemptedQuizzes.reduce((sum, quiz) => sum + (quiz.best_score ?? 0), 0) / attemptedQuizzes.length)
        : null
    const recentQuizzes = (data?.quizzes ?? []).slice(0, 4)

    const gettingStarted = [
        { done: (readyDocuments ?? 0) > 0, label: "Upload your notes to the Knowledge Base", href: "/knowledge-base" },
        { done: (data?.quizzes?.length ?? 0) > 0, label: "Generate your first practice quiz", href: "/generate-questions" },
        { done: attemptedQuizzes.length > 0, label: "Take a quiz and check your score", href: "/my-quizzes" },
    ]
    const showGettingStarted = data !== null && gettingStarted.some((step) => !step.done)

    const name = data?.user?.display_name?.trim().split(/\s+/)[0]

    return (
        <main className="mx-auto w-full max-w-6xl space-y-8">
            <PageHeader
                title={data ? `${greeting()}${name ? `, ${name}` : ""}` : "Overview"}
                actions={data?.progress ? <Streak {...data.progress.streak} /> : null}
            />

            <section className={cn("grid grid-cols-[minmax(0,1fr)] items-start gap-6", (data === null || data.progress) && "lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]")}>
                {data === null ? (
                    <>
                        <Skeleton className="h-72 rounded-2xl" />
                        <Skeleton className="h-72 rounded-xl" />
                    </>
                ) : (
                    <>
                        <TodayCard card={data.dueCard} dueTotal={data.dueTotal} hasCards={data.flashcardTotal !== 0} />
                        {data.progress ? <Goals goals={data.progress.missions} /> : null}
                    </>
                )}
            </section>

            <nav aria-label="Start something new" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {quickActions.map((action) => (
                    <Link
                        key={action.href}
                        to={action.href}
                        className="flex items-start gap-3 rounded-xl bg-card p-4 shadow-soft transition-[scale,background-color] duration-150 hover:bg-accent active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                        <action.icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span className="min-w-0">
                            <span className="block font-semibold">{action.title}</span>
                            <span className="block text-sm text-muted-foreground">{action.description}</span>
                        </span>
                    </Link>
                ))}
            </nav>

            <section className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
                <div className="space-y-6">
                    <DueSoon />
                    <Card>
                        <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
                            <div className="space-y-1">
                                <CardTitle>Recent quizzes</CardTitle>
                                <CardDescription>Your latest practice sets</CardDescription>
                            </div>
                            <Button asChild variant="ghost" size="sm">
                                <Link to="/my-quizzes">View all</Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {data === null ? (
                                <div className="space-y-2">
                                    {[0, 1, 2].map((key) => <Skeleton key={key} className="h-14 rounded-lg" />)}
                                </div>
                            ) : recentQuizzes.length === 0 ? (
                                <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-5">
                                    <p className="text-sm text-muted-foreground">No quizzes yet. Generate one from any topic or your uploaded notes.</p>
                                    <Button asChild size="sm">
                                        <Link to="/generate-questions">Generate a quiz</Link>
                                    </Button>
                                </div>
                            ) : (
                                <ul className="divide-y">
                                    {recentQuizzes.map((quiz) => (
                                        <li key={quiz.id}>
                                            <Link
                                                to={`/my-quizzes/${quiz.id}`}
                                                className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            >
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium">{quiz.title}</p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {[quiz.subject, `${quiz.num_questions} questions`].filter(Boolean).join(", ")}
                                                    </p>
                                                </div>
                                                <div className="flex shrink-0 items-center gap-2">
                                                    <Badge variant="secondary" className="capitalize">{quiz.difficulty}</Badge>
                                                    <span className="w-12 text-right text-sm font-semibold tabular-nums">
                                                        {quiz.best_score === null || quiz.best_score === undefined ? "New" : `${Math.round(quiz.best_score)}%`}
                                                    </span>
                                                </div>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>
                <div className="space-y-6">
                    {showGettingStarted ? (
                        <Card>
                            <CardHeader>
                                <CardTitle>Getting started</CardTitle>
                                <CardDescription>Three steps to get the most out of StudyBuddy</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <ol className="space-y-1">
                                    {gettingStarted.map((step) => (
                                        <li key={step.label}>
                                            <Link
                                                to={step.href}
                                                className="flex items-center gap-3 rounded-lg p-2 text-sm transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            >
                                                {step.done ? (
                                                    <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Done" />
                                                ) : (
                                                    <Circle className="size-5 shrink-0 text-muted-foreground" aria-label="To do" />
                                                )}
                                                <span className={cn(step.done && "text-muted-foreground line-through")}>{step.label}</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ol>
                            </CardContent>
                        </Card>
                    ) : null}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle>So far</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {data === null ? (
                                <Skeleton className="h-52 rounded-lg" />
                            ) : (
                                <dl className="divide-y">
                                    <Stat label="Notes ready" value={readyDocuments === undefined ? "—" : String(readyDocuments)} />
                                    <Stat
                                        label="Quizzes"
                                        value={data.quizzes ? String(data.quizzes.length) : "—"}
                                        hint={data.quizzes ? `${attemptedQuizzes.length} attempted` : undefined}
                                    />
                                    <Stat
                                        label="Average best score"
                                        value={averageBest === null ? "—" : `${averageBest}%`}
                                        hint={averageBest === null ? "Take a quiz to see this" : undefined}
                                    />
                                    <Stat label="Flashcards" value={data.flashcardTotal === null ? "—" : String(data.flashcardTotal)} />
                                </dl>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </section>
        </main>
    )
}
