import { lazy, Suspense, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { CheckCircle2, Circle } from "lucide-react"

import IndexCard from "@/components/IndexCard"
import PageHeader from "@/components/PageHeader"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { navItems } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import AuthService from "@/services/authService"
import DocumentService from "@/services/documentService"
import FlashcardService from "@/services/flashcardService"
import QuizService from "@/services/quizService"
import type { DocumentMetadata, Flashcard, QuizSummary, User } from "@/types/type.ts"

// Loaded on demand, so the overview does not wait for the markdown + KaTeX bundle
const Markdown = lazy(() => import("@/components/Markdown"))

type OverviewData = {
    user: User | null
    documents: DocumentMetadata[] | null
    quizzes: QuizSummary[] | null
    flashcardTotal: number | null
    dueTotal: number | null
    dueCard: Flashcard | null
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

function Progress({ label, value, hint }: { label: string; value: string; hint?: string }) {
    return (
        <div className="flex items-baseline justify-between gap-4 py-3">
            <dt>
                {label}
                {hint ? <span className="block text-sm text-muted-foreground">{hint}</span> : null}
            </dt>
            <dd className="text-xl font-bold">{value}</dd>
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
            top="Today"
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
        ]).then(([user, documents, quizzes, flashcards, due]) => {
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
            />

            <section className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
                {data === null ? (
                    <>
                        <Skeleton className="h-64" />
                        <Skeleton className="h-64" />
                    </>
                ) : (
                    <>
                        <TodayCard card={data.dueCard} dueTotal={data.dueTotal} hasCards={data.flashcardTotal !== 0} />
                        <dl aria-label="Your progress" className="divide-y">
                            <Progress label="Notes ready" value={readyDocuments === undefined ? "—" : String(readyDocuments)} />
                            <Progress
                                label="Quizzes"
                                value={data.quizzes ? String(data.quizzes.length) : "—"}
                                hint={data.quizzes ? `${attemptedQuizzes.length} attempted` : undefined}
                            />
                            <Progress
                                label="Average best score"
                                value={averageBest === null ? "—" : `${averageBest}%`}
                                hint={averageBest === null ? "Take a quiz to see this" : undefined}
                            />
                            <Progress label="Flashcards" value={data.flashcardTotal === null ? "—" : String(data.flashcardTotal)} />
                        </dl>
                    </>
                )}
            </section>

            <nav aria-label="Start something new" className="flex flex-wrap gap-2">
                {quickActions.map((action) => (
                    <Button key={action.href} asChild variant="outline">
                        <Link to={action.href}>
                            <action.icon aria-hidden="true" />
                            {action.title}
                        </Link>
                    </Button>
                ))}
            </nav>

            <section className={cn("grid gap-4", showGettingStarted && "lg:grid-cols-[1fr_minmax(0,22rem)]")}>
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
            </section>
        </main>
    )
}
