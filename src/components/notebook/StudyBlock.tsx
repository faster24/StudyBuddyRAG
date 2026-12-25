import { useState, type ReactNode } from "react"
import type { Editor } from "@tiptap/core"
import { NodeViewWrapper } from "@tiptap/react"
import { RefreshCw } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import type { StudyItem } from "@/hooks/use-study-item"
import { confirm } from "@/lib/dialogs"
import { getErrorMessage } from "@/lib/errors"
import { repoint } from "./study"

type StudyBlockProps = {
    editor: Editor
    blockId: string
    status: StudyItem<unknown>["status"]
    onRetry: () => void
    onRemove: () => void
    noun: "quiz" | "flashcards"
    // Makes a new quiz or set, and returns the attributes that point at it
    another: () => Promise<Record<string, unknown>>
    children: ReactNode
}

/** What the quiz and flashcards blocks share: loading, deleted, failed, and making another version. */
export default function StudyBlock({ editor, blockId, status, onRetry, onRemove, noun, another, children }: StudyBlockProps) {
    const [making, setMaking] = useState(false)
    const quiz = noun === "quiz"
    const place = quiz ? "Quizzes" : "Flashcards"

    const makeAnother = async () => {
        if (!(await confirm({
            title: quiz ? "Make a new quiz?" : "Make new cards?", action: quiz ? "Make quiz" : "Make cards",
            description: `It uses the same material, and one of today's ${quiz ? "quizzes" : "flashcard sets"}. The old ${quiz ? "quiz stays" : "cards stay"} in ${place}.`,
        }))) return
        try {
            setMaking(true)
            const attributes = await another()
            if (!repoint(editor, blockId, attributes)) toast.success(`The new version is ready in ${place}. This page was closed before it could be added.`)
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't make another version. Please try again."))
        } finally {
            setMaking(false)
        }
    }

    return (
        <NodeViewWrapper data-study role="group" aria-label={quiz ? "Quiz" : "Flashcards"} className="space-y-3 whitespace-normal rounded-xl border p-4">
            {status === "loading" ? <Skeleton className="h-16 w-full" /> : status === "gone" ? (
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    {quiz ? "This quiz is" : "These flashcards are"} no longer available.
                    {editor.isEditable ? <Button type="button" size="sm" variant="outline" onClick={onRemove}>Remove block</Button> : null}
                </div>
            ) : status === "failed" ? (
                <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
                    {quiz ? "This quiz" : "These flashcards"} couldn't be loaded.
                    <Button type="button" size="sm" variant="outline" onClick={onRetry}>Try again</Button>
                </div>
            ) : (
                <>
                    {children}
                    {!editor.isEditable ? null : making ? (
                        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Spinner className="size-4" /> Making another version… this can take a minute. Keep this page open.</p>
                    ) : (
                        <Button type="button" size="sm" variant="ghost" onClick={() => void makeAnother()}><RefreshCw className="size-4" /> Another version</Button>
                    )}
                </>
            )}
        </NodeViewWrapper>
    )
}
