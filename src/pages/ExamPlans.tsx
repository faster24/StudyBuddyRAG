import { type FormEvent, useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"

import PageHeader from "@/components/PageHeader"
import UsageLeft from "@/components/UsageLeft"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { confirm } from "@/lib/dialogs"
import { getErrorMessage } from "@/lib/errors"
import DocumentService from "@/services/documentService"
import PlanService from "@/services/planService"
import type { DocumentMetadata, ExamPlan } from "@/types/type.ts"

const longDate = (day: string) =>
    new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })

const tomorrow = () => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    return d.toLocaleDateString("en-CA") // YYYY-MM-DD in local time
}

function PlanCard({ plan, onChange }: { plan: ExamPlan; onChange: () => Promise<void> }) {
    const [busy, setBusy] = useState<"make" | "delete" | null>(null)
    const percent = plan.total_sections ? Math.round((plan.covered_sections / plan.total_sections) * 100) : 0

    const make = async () => {
        try {
            setBusy("make")
            const { cards } = await PlanService.makeTodaysCards(plan.id)
            toast.success(`${cards.length} new cards added to today's review`)
            await onChange()
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't make today's cards. Please try again."))
        } finally {
            setBusy(null)
        }
    }

    const remove = async () => {
        if (!(await confirm({ title: `Delete the plan for ${plan.name}?`, description: "Cards you've already made stay in Flashcards.", action: "Delete plan", destructive: true }))) {
            return
        }
        try {
            setBusy("delete")
            await PlanService.remove(plan.id)
            await onChange()
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't delete the plan."))
            setBusy(null)
        }
    }

    let today: string
    if (plan.exam_passed) today = "This exam has passed."
    else if (plan.finished) today = "Every section has cards. Keep up with your reviews until the exam."
    else if (plan.done_today) today = "Today's cards are made. Come back tomorrow for the next sections."
    else today = `Today: ${plan.todays_share} ${plan.todays_share === 1 ? "section" : "sections"} to turn into cards.`

    return (
        <Card>
            <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
                <div className="space-y-1">
                    <CardTitle>{plan.name}</CardTitle>
                    <CardDescription>
                        Exam {longDate(plan.exam_date)}
                        {!plan.exam_passed ? ` · ${plan.days_left} study ${plan.days_left === 1 ? "day" : "days"} left` : ""}
                    </CardDescription>
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label={`Delete plan ${plan.name}`}
                        disabled={busy !== null} onClick={() => void remove()}>
                    <Trash2 className="size-4" />
                </Button>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-1.5">
                    <div className="flex justify-between text-sm">
                        <span>{plan.covered_sections} of {plan.total_sections} sections covered</span>
                        <span className="tabular-nums text-muted-foreground">{percent}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`${plan.name} progress`}
                         aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
                        <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
                    </div>
                </div>

                {plan.behind && !plan.finished && !plan.exam_passed ? (
                    <p className="text-sm text-destructive">
                        Behind schedule: there's more left than one set a day can cover before the exam.
                    </p>
                ) : null}

                <p className="text-sm">{today}</p>

                <div className="flex flex-wrap items-center gap-3">
                    <Button type="button" onClick={() => void make()}
                            disabled={busy !== null || plan.done_today || plan.finished || plan.exam_passed}>
                        {busy === "make" ? <Spinner className="h-4 w-4" /> : null}
                        {busy === "make" ? "Making cards..." : "Make today's cards"}
                    </Button>
                    {plan.due_today > 0 ? (
                        <Button asChild variant="outline">
                            <Link to="/review">Review {plan.due_today} due</Link>
                        </Button>
                    ) : null}
                    {!plan.done_today && !plan.finished && !plan.exam_passed ? <UsageLeft task="flashcards" /> : null}
                </div>
            </CardContent>
        </Card>
    )
}

export default function ExamPlans() {
    const [plans, setPlans] = useState<ExamPlan[] | null>(null)
    const [documents, setDocuments] = useState<DocumentMetadata[]>([])
    const [error, setError] = useState<string | null>(null)

    const [name, setName] = useState("")
    const [examDate, setExamDate] = useState("")
    const [docIds, setDocIds] = useState<string[]>([])
    const [isCreating, setIsCreating] = useState(false)

    const load = useCallback(async () => {
        try {
            setError(null)
            const [p, d] = await Promise.all([PlanService.list(), DocumentService.list()])
            setPlans(p)
            setDocuments(d.documents.filter((doc) => doc.status === "completed"))
        } catch (err) {
            setError(getErrorMessage(err, "We couldn't load your exam plans."))
            setPlans([])
        }
    }, [])

    useEffect(() => {
        void load()
    }, [load])

    const toggleDoc = (id: string, checked: boolean) =>
        setDocIds((ids) => (checked ? [...ids, id] : ids.filter((d) => d !== id)))

    const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        try {
            setIsCreating(true)
            await PlanService.create({ name: name.trim(), exam_date: examDate, doc_ids: docIds })
            setName("")
            setExamDate("")
            setDocIds([])
            toast.success("Exam plan created")
            await load()
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't create the plan."))
        } finally {
            setIsCreating(false)
        }
    }

    const canCreate = name.trim() && examDate && docIds.length > 0 && !isCreating

    return (
        <main className="w-full space-y-6">
            <PageHeader
                title="Exam plans"
                description="Pick an exam date and the notes it covers. Each day you turn that day's share into flashcards; the last two days are for review."
            />

            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Plans unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{error}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            ) : null}

            {plans === null ? (
                <Skeleton className="h-40 w-full rounded-xl" />
            ) : (
                plans.map((plan) => <PlanCard key={plan.id} plan={plan} onChange={load} />)
            )}

            <Card>
                <CardHeader>
                    <CardTitle>New exam plan</CardTitle>
                    <CardDescription>Only documents that finished processing can be added.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form className="space-y-5" onSubmit={(e) => void handleCreate(e)}>
                        <div className="grid gap-4 md:grid-cols-2">
                            <label htmlFor="plan-name" className="space-y-2 text-sm font-medium">
                                Exam name
                                <Input id="plan-name" value={name} onChange={(e) => setName(e.target.value)}
                                       placeholder="e.g. Biology final" maxLength={100} required />
                            </label>
                            <label htmlFor="plan-date" className="space-y-2 text-sm font-medium">
                                Exam date
                                <Input id="plan-date" type="date" min={tomorrow()} value={examDate}
                                       onChange={(e) => setExamDate(e.target.value)} required />
                            </label>
                        </div>

                        <fieldset className="space-y-2">
                            <legend className="text-sm font-medium">Documents it covers</legend>
                            {documents.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    No processed documents yet. <Link className="text-primary hover:underline" to="/knowledge-base">Upload your notes</Link> first.
                                </p>
                            ) : (
                                <ul className="grid gap-2 sm:grid-cols-2">
                                    {documents.map((doc) => (
                                        <li key={doc.id}>
                                            <label htmlFor={`plan-doc-${doc.id}`} className="flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm hover:bg-accent">
                                                <Checkbox id={`plan-doc-${doc.id}`} checked={docIds.includes(doc.id)}
                                                          onCheckedChange={(c) => toggleDoc(doc.id, c === true)} />
                                                <span className="min-w-0 flex-1 truncate">{doc.filename}</span>
                                                <Badge variant="outline">{doc.chunks_count} sections</Badge>
                                            </label>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </fieldset>

                        <Button type="submit" disabled={!canCreate}>
                            {isCreating ? <Spinner className="h-4 w-4" /> : null}
                            Create plan
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </main>
    )
}
