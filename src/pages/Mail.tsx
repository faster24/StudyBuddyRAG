import { type FormEvent, useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { RefreshCw } from "lucide-react"
import { toast } from "sonner"

import ActionItem from "@/components/mail/ActionItem"
import FindingsList from "@/components/mail/FindingsList"
import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import UsageLeft from "@/components/UsageLeft"
import { getErrorMessage } from "@/lib/errors"
import { MAIL_UPDATED_EVENT } from "@/lib/events"
import IntegrationService from "@/services/integrationService"
import MailService from "@/services/mailService"
import type { Integration, MailAction, MailAnswer, MailFinding } from "@/types/type.ts"

export default function Mail() {
    const [gmail, setGmail] = useState<Integration | null>(null)
    const [findings, setFindings] = useState<MailFinding[]>([])
    const [actions, setActions] = useState<MailAction[]>([])
    const [error, setError] = useState<string | null>(null)
    const [isChecking, setIsChecking] = useState(false)
    const [text, setText] = useState("")
    const [isAsking, setIsAsking] = useState(false)
    const [answer, setAnswer] = useState<MailAnswer | null>(null)

    const load = useCallback(async () => {
        try {
            const [all, f, a] = await Promise.all([IntegrationService.list(), MailService.findings(), MailService.actions()])
            setGmail(all.find((i) => i.provider === "gmail") ?? null)
            setFindings(f)
            setActions(a)
            setError(null)
        } catch (err) {
            setError(getErrorMessage(err, "We couldn't load your mail page."))
        }
    }, [])

    useEffect(() => {
        const refresh = () => void load()
        refresh()
        window.addEventListener(MAIL_UPDATED_EVENT, refresh)
        return () => window.removeEventListener(MAIL_UPDATED_EVENT, refresh)
    }, [load])

    const checkNow = async () => {
        try {
            setIsChecking(true)
            const found = await MailService.check(true)
            toast(found ? `${found} new ${found === 1 ? "thing" : "things"} found` : "Nothing new found")
        } catch (err) {
            toast.error(getErrorMessage(err, "We couldn't check your mail."))
        } finally {
            setIsChecking(false)
            // Also after an error: earlier parts may have found something, or Gmail may need reconnecting
            void load()
        }
    }

    const ask = async (event: FormEvent) => {
        event.preventDefault()
        if (!text.trim() || isAsking) return
        try {
            setIsAsking(true)
            setAnswer(null)
            const next = await MailService.ask(text.trim())
            setAnswer(next)
            setActions((old) => [...next.actions, ...old])
            setText("")
        } catch (err) {
            toast.error(getErrorMessage(err, "We couldn't do this with your mail."))
            void load()
        } finally {
            setIsAsking(false)
        }
    }

    const connected = gmail?.status === "connected"
    return (
        <main className="w-full space-y-6">
            <PageHeader title="Mail" description="Dates found in your mail, and help with organising and replying."
                        actions={connected && gmail.permissions.find_events ? (
                            <Button type="button" variant="outline" size="icon" className="size-10" disabled={isChecking} onClick={() => void checkNow()}
                                    aria-label={isChecking ? "Checking mail" : "Check mail now"} title="Check mail now">
                                <RefreshCw className={isChecking ? "animate-spin" : undefined} aria-hidden="true" />
                            </Button>
                        ) : null} />

            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Mail unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{error}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            ) : null}
            {!gmail && !error ? <Skeleton className="h-48 w-full" /> : null}

            {gmail && !connected ? (
                <Alert>
                    <AlertTitle>{gmail.status === "reconnect" ? "Gmail needs to be connected again" : "Gmail isn't connected"}</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{gmail.status === "reconnect" ? "Google's permission has ended, so new mail isn't being checked."
                            : "Connect it to find exams and deadlines in your mail, and to get help with replies."}</p>
                        <Button asChild size="sm"><Link to="/integrations">Open Integrations</Link></Button>
                    </AlertDescription>
                </Alert>
            ) : null}

            {gmail && gmail.status !== "disconnected" ? (
                <section className="space-y-3" aria-labelledby="found-heading">
                    <div>
                        <h2 id="found-heading" className="text-lg font-semibold">Found in your mail</h2>
                        <p className="text-sm text-muted-foreground">AI can miss things and doesn't read attachments, so keep an eye on important mail yourself.</p>
                    </div>
                    {findings.length ? <FindingsList findings={findings} onChange={() => void load()} /> : (
                        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                            {gmail.permissions.find_events ? "Nothing coming up. New mail is checked while StudyBuddy is open." : "Finding events is switched off in Integrations."}
                        </p>
                    )}
                </section>
            ) : null}

            {connected ? (
                <section className="space-y-3" aria-labelledby="ask-heading">
                    <h2 id="ask-heading" className="text-lg font-semibold">Ask about your mail</h2>
                    <form className="space-y-2" onSubmit={(e) => void ask(e)}>
                        <Textarea aria-labelledby="ask-heading" value={text} rows={3} maxLength={2000} disabled={isAsking} onChange={(e) => setText(e.target.value)}
                                  placeholder={gmail.permissions.organise ? "Archive this week's newsletters, and reply to Dr. Lin that I'll be there" : "What did Dr. Lin write about the midterm?"} />
                        <div className="flex flex-wrap items-center gap-3">
                            <Button type="submit" disabled={isAsking || !text.trim()}>
                                {isAsking ? <Spinner className="h-4 w-4" /> : null}
                                {isAsking ? "Working..." : "Ask"}
                            </Button>
                            <UsageLeft task="mail" />
                        </div>
                    </form>
                    <div aria-live="polite" className="space-y-2">
                        {answer ? (
                            <div className="space-y-2 rounded-lg border bg-card p-4 text-sm">
                                {/* Plain text on purpose: an answer can repeat what a stranger wrote */}
                                <p className="whitespace-pre-wrap break-words">{answer.answer}</p>
                                {answer.notes.map((note) => <p key={note} className="text-muted-foreground">{note}</p>)}
                                <p className="text-xs text-muted-foreground">Looked at {answer.looked_at} {answer.looked_at === 1 ? "mail" : "mails"}, 25 at most.</p>
                            </div>
                        ) : null}
                    </div>
                </section>
            ) : null}

            {connected && actions.length ? (
                <section className="space-y-3" aria-labelledby="actions-heading">
                    <h2 id="actions-heading" className="text-lg font-semibold">Replies and recent changes</h2>
                    <ul className="space-y-3">
                        {actions.map((a) => (
                            <ActionItem key={a.id} action={a} canSend={gmail.permissions.send}
                                        onChange={(next) => setActions((old) => old.map((o) => o.id === next.id ? next : o))} />
                        ))}
                    </ul>
                </section>
            ) : null}
        </main>
    )
}
