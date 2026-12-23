import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { getErrorMessage } from "@/lib/errors"
import { describeAction } from "@/lib/mail"
import MailService from "@/services/mailService"
import type { MailAction } from "@/types/type.ts"

type Props = { action: MailAction; canSend: boolean; onChange: (action: MailAction) => void }

// Something the AI did with an Undo, or a reply that waits for the student
export default function ActionItem({ action, canSend, onChange }: Props) {
    const [subject, setSubject] = useState(action.subject ?? "")
    const [body, setBody] = useState(action.body ?? "")
    const [busy, setBusy] = useState(false)

    const run = async (work: () => Promise<MailAction>, fallback: string) => {
        try {
            setBusy(true)
            onChange(await work())
        } catch (err) {
            toast.error(getErrorMessage(err, fallback))
        } finally {
            setBusy(false)
        }
    }

    const text = describeAction(action)
    if (text !== null) {
        return (
            <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-4 py-3 text-sm">
                <span className="min-w-0 break-words">{text}</span>
                {action.status === "done" ? (
                    <Button type="button" size="sm" variant="outline" disabled={busy} aria-label={`Undo: ${text}`}
                            onClick={() => void run(() => MailService.undo(action.id), "We couldn't undo this.")}>
                        Undo
                    </Button>
                ) : null}
            </li>
        )
    }

    const finish = (how: "send" | "draft") => run(() => MailService.finishReply(action.id, how, { subject, body }),
        how === "send" ? "We couldn't send this." : "We couldn't save the draft.")
    return (
        <li className="rounded-lg border bg-card p-4">
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void finish(canSend ? "send" : "draft") }}>
                <p className="break-words text-sm"><span className="font-medium">To:</span> {action.to}</p>
                <div className="space-y-2">
                    <label htmlFor={`${action.id}-subject`} className="text-sm font-medium">Subject</label>
                    <Input id={`${action.id}-subject`} value={subject} maxLength={300} disabled={busy} onChange={(e) => setSubject(e.target.value)} />
                </div>
                <div className="space-y-2">
                    <label htmlFor={`${action.id}-body`} className="text-sm font-medium">Message</label>
                    <Textarea id={`${action.id}-body`} value={body} rows={8} maxLength={10_000} required disabled={busy} onChange={(e) => setBody(e.target.value)} />
                </div>
                <div className="flex flex-wrap gap-2">
                    {canSend ? <Button type="submit" size="sm" disabled={busy}>Send</Button> : null}
                    <Button type={canSend ? "button" : "submit"} size="sm" variant={canSend ? "outline" : "default"} disabled={busy}
                            onClick={canSend ? () => void finish("draft") : undefined}>
                        Save to Gmail drafts
                    </Button>
                    <Button type="button" size="sm" variant="ghost" disabled={busy}
                            onClick={() => void run(() => MailService.discardReply(action.id), "We couldn't discard this.")}>
                        Discard
                    </Button>
                </div>
            </form>
        </li>
    )
}
