import { useCallback, useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft } from "lucide-react"

import QuizPlayer from "@/components/QuizPlayer"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getErrorMessage } from "@/lib/errors"
import QuizService from "@/services/quizService"
import type { QuizDetail } from "@/types/type.ts"

const toTop = () => window.scrollTo({ top: 0, behavior: "smooth" })

export default function QuizTake() {
    const { quizId = "" } = useParams()
    const [quiz, setQuiz] = useState<QuizDetail | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)

    const loadQuiz = useCallback(async () => {
        try {
            setIsLoading(true)
            setLoadError(null)
            setQuiz(await QuizService.get(quizId))
        } catch (err) {
            setLoadError(getErrorMessage(err, "We couldn't load this quiz."))
        } finally {
            setIsLoading(false)
        }
    }, [quizId])

    useEffect(() => {
        void loadQuiz()
    }, [loadQuiz])

    return (
        <main className="w-full space-y-6">
            <Button asChild variant="ghost" size="sm" className="-ml-2">
                <Link to="/my-quizzes">
                    <ArrowLeft className="h-4 w-4" />
                    My Quizzes
                </Link>
            </Button>

            {isLoading ? (
                <section className="space-y-4">
                    <Skeleton className="h-10 w-2/3" />
                    <Skeleton className="h-48 rounded-xl" />
                </section>
            ) : null}

            {loadError ? (
                <Alert variant="destructive">
                    <AlertTitle>Quiz unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{loadError}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void loadQuiz()}>
                            Retry
                        </Button>
                    </AlertDescription>
                </Alert>
            ) : null}

            {quiz ? (
                <>
                    <header className="space-y-2">
                        <h1 className="text-2xl font-semibold">{quiz.title}</h1>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                            <Badge variant="secondary" className="capitalize">{quiz.difficulty}</Badge>
                            {quiz.subject ? <span>{quiz.subject}</span> : null}
                            <span>{quiz.questions.length} questions</span>
                        </div>
                    </header>
                    <QuizPlayer key={quiz.id} quiz={quiz} onTop={toTop} />
                </>
            ) : null}
        </main>
    )
}
