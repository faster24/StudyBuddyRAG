import { useRef, useState } from "react"
import type { NodeViewProps } from "@tiptap/react"

import QuizPlayer from "@/components/QuizPlayer"
import { Button } from "@/components/ui/button"
import { useStudyItem } from "@/hooks/use-study-item"
import QuizService from "@/services/quizService"
import type { QuizAttemptResponse } from "@/types/type.ts"
import StudyBlock from "./StudyBlock"

export default function QuizBlockView({ node, editor, deleteNode }: NodeViewProps) {
    const quizId = String(node.attrs.quizId)
    const { status, data: quiz, reload } = useStudyItem(quizId, QuizService.get)
    const [openId, setOpenId] = useState<string | null>(null)
    // Newer than what was loaded, once the quiz has been taken here
    const [latest, setLatest] = useState<QuizAttemptResponse | null>(null)
    const top = useRef<HTMLDivElement>(null)

    const last = latest?.quiz_id === quizId ? latest.percentage : quiz?.last_score
    const best = Math.max(last ?? 0, quiz?.best_score ?? 0)
    const open = openId === quizId

    return (
        <StudyBlock editor={editor} blockId={String(node.attrs.id)} status={status} onRetry={reload} onRemove={deleteNode} noun="quiz"
            another={async () => ({ quizId: (await QuizService.another(quizId)).id })}>
            {quiz ? (
                <>
                    <div ref={top} className="flex scroll-mt-32 flex-wrap items-center justify-between gap-3">
                        <div>
                            <p className="font-semibold">{quiz.title}</p>
                            <p className="text-sm text-muted-foreground">
                                {quiz.questions.length} {quiz.questions.length === 1 ? "question" : "questions"} · {quiz.difficulty}
                                {last === null || last === undefined ? "" : ` · Last ${Math.round(last)}% · Best ${Math.round(best)}%`}
                            </p>
                        </div>
                        <Button type="button" size="sm" variant={open ? "outline" : "default"} aria-expanded={open} onClick={() => setOpenId(open ? null : quizId)}>
                            {open ? "Close" : last === null || last === undefined ? "Start" : "Retake"}
                        </Button>
                    </div>
                    {open ? <QuizPlayer key={quizId} quiz={quiz} onTop={() => { top.current?.scrollIntoView({ block: "start" }) }}
                        onResult={(result) => { setLatest(result) }} /> : null}
                </>
            ) : null}
        </StudyBlock>
    )
}
