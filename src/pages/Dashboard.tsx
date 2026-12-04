import { lazy, Suspense, useEffect, useState } from "react"
import { LayoutDashboard } from "@/lib/icons"

import PageHeader from "@/components/PageHeader"
import SectHall from "@/components/SectHall"
import { Skeleton } from "@/components/ui/skeleton"
import { useProgress } from "@/hooks/useProgress"
import AuthService from "@/services/authService"
import DocumentService from "@/services/documentService"
import FlashcardService from "@/services/flashcardService"
import QuizService from "@/services/quizService"
import type { DocumentMetadata, QuizSummary, User } from "@/types/type.ts"

// The map carries the building art, so it loads in its own chunk
const SectMap = lazy(() => import("@/components/SectMap"))

type OverviewData = {
    user: User | null
    documents: DocumentMetadata[] | null
    quizzes: QuizSummary[] | null
    flashcardTotal: number | null
}

const greeting = (): string => {
    const hour = new Date().getHours()
    if (hour < 12) return "Good morning"
    if (hour < 18) return "Good afternoon"
    return "Good evening"
}

const valueOf = <T,>(result: PromiseSettledResult<T>): T | null => (result.status === "fulfilled" ? result.value : null)

export default function Dashboard() {
    const [data, setData] = useState<OverviewData | null>(null)
    const { progress, error } = useProgress()

    useEffect(() => {
        let active = true
        // Each source loads independently so one failing request doesn't blank the page
        void Promise.allSettled([
            AuthService.getCurrentUser(),
            DocumentService.list(),
            QuizService.list(),
            FlashcardService.list(1),
        ]).then(([user, documents, quizzes, flashcards]) => {
            if (!active) {
                return
            }
            setData({
                user: valueOf(user),
                documents: valueOf(documents)?.documents ?? null,
                quizzes: valueOf(quizzes)?.quizzes ?? null,
                flashcardTotal: valueOf(flashcards)?.total ?? null,
            })
        })
        return () => {
            active = false
        }
    }, [])

    const readyDocuments = data?.documents?.filter((doc) => doc.status === "completed").length ?? null
    const attemptedQuizzes = data?.quizzes?.filter((quiz) => quiz.best_score !== null && quiz.best_score !== undefined) ?? []
    const bestScore = attemptedQuizzes.length
        ? Math.round(Math.max(...attemptedQuizzes.map((quiz) => quiz.best_score ?? 0)))
        : null

    const starter = [
        { done: (readyDocuments ?? 0) > 0, label: "Store your notes in the Library Pavilion", href: "/knowledge-base" },
        { done: (data?.quizzes?.length ?? 0) > 0, label: "Post your first challenge", href: "/generate-questions" },
        { done: attemptedQuizzes.length > 0, label: "Win your first duel", href: "/my-quizzes" },
    ]

    const name = data?.user?.display_name?.trim().split(/\s+/)[0]

    return (
        <main className="w-full space-y-6">
            <PageHeader
                icon={LayoutDashboard}
                title={data ? `${greeting()}${name ? `, ${name}` : ""}` : "Sect Hall"}
                hint="Sect Hall · Overview"
                description="Choose a place in the sect to continue your training."
            />

            <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_20rem] 2xl:items-start">
                <Suspense fallback={<Skeleton className="aspect-[3/2] w-full rounded-xl" />}>
                    <SectMap
                        equipped={progress?.equipped}
                        stats={{
                            notes: data ? readyDocuments : null,
                            quizzes: data?.quizzes?.length ?? null,
                            bestScore,
                            cards: data?.flashcardTotal ?? null,
                            missionsDone: progress ? progress.missions.filter((m) => m.done).length : null,
                            missionsTotal: progress?.missions.length ?? null,
                            unlocked: progress ? progress.cosmetics.filter((c) => c.unlocked).length : null,
                        }}
                    />
                </Suspense>
                <SectHall progress={progress} error={error} starter={data ? starter : []} />
            </div>
        </main>
    )
}
