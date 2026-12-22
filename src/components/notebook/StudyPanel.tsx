import { useState, type FormEvent } from "react"
import { Layers3, ListChecks } from "lucide-react"

import UsageLeft from "@/components/UsageLeft"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import type { QuizDifficulty } from "@/types/type.ts"
import type { StudyRequest } from "./study"

const MIN_QUESTIONS = 3
const MAX_QUESTIONS = 20

const difficulties: [QuizDifficulty, string][] = [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]]
const styles: [string, string][] = [["adaptive", "Mixed"], ["quick", "Quick recall"], ["deep", "Why and how"], ["exam", "Exam style"]]

export type StudyOptions = { topic: string; count: number; difficulty: QuizDifficulty; mode: string }

type StudyPanelProps = { request: StudyRequest; making: boolean; error: string | null; onMake: (options: StudyOptions) => void }

function Choice<T extends string>({ legend, options, value, onChange }: { legend: string; options: [T, string][]; value: T; onChange: (value: T) => void }) {
    return (
        <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{legend}</legend>
            <div className="flex flex-wrap gap-2">
                {options.map(([option, label]) => (
                    <Button key={option} type="button" size="sm" variant={value === option ? "default" : "outline"} aria-pressed={value === option} onClick={() => onChange(option)}>{label}</Button>
                ))}
            </div>
        </fieldset>
    )
}

/** What to make a quiz or cards about. PageEditor does the making, so closing this doesn't stop it. */
export default function StudyPanel({ request, making, error, onMake }: StudyPanelProps) {
    const quiz = request.kind === "quiz"
    const [topic, setTopic] = useState("")
    const [count, setCount] = useState(5)
    const [difficulty, setDifficulty] = useState<QuizDifficulty>("medium")
    const [mode, setMode] = useState("adaptive")
    const countOk = !quiz || (Number.isInteger(count) && count >= MIN_QUESTIONS && count <= MAX_QUESTIONS)
    const ready = countOk && Boolean(request.text || topic.trim()) && !making

    const submit = (event: FormEvent) => {
        event.preventDefault()
        if (ready) onMake({ topic: topic.trim(), count, difficulty, mode })
    }

    return (
        <form onSubmit={submit} className="space-y-5">
            {request.text ? (
                <div className="space-y-1">
                    <p className="text-sm font-medium">About this text</p>
                    <p className="line-clamp-4 whitespace-pre-wrap break-words border-l-2 pl-3 text-sm text-muted-foreground">{request.text}</p>
                </div>
            ) : (
                <div className="space-y-2">
                    <Label htmlFor="study-topic">Topic</Label>
                    <Input id="study-topic" autoFocus value={topic} maxLength={quiz ? 200 : 100} placeholder="e.g. Acids and bases" onChange={(event) => setTopic(event.target.value)} />
                </div>
            )}
            {quiz ? (
                <>
                    <div className="space-y-2">
                        <Label htmlFor="study-count">Number of questions</Label>
                        <Input id="study-count" type="number" autoFocus={Boolean(request.text)} className="w-24" min={MIN_QUESTIONS} max={MAX_QUESTIONS} value={Number.isNaN(count) ? "" : count} onChange={(event) => setCount(event.target.valueAsNumber)} />
                        {countOk ? null : <p className="text-xs text-destructive">Choose between {MIN_QUESTIONS} and {MAX_QUESTIONS} questions.</p>}
                    </div>
                    <Choice legend="Difficulty" options={difficulties} value={difficulty} onChange={setDifficulty} />
                </>
            ) : <Choice legend="Style" options={styles} value={mode} onChange={setMode} />}
            <Button type="submit" disabled={!ready}>
                {making ? <Spinner className="size-4" /> : quiz ? <ListChecks className="size-4" /> : <Layers3 className="size-4" />} {quiz ? "Make a quiz" : "Make flashcards"}
            </Button>
            <UsageLeft task={quiz ? "quizzes" : "flashcards"} />
            {making ? <p role="status" className="text-sm text-muted-foreground">Working… this can take a minute. You can close this panel, but keep the page open so it can be added.</p> : null}
            {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : null}
        </form>
    )
}
