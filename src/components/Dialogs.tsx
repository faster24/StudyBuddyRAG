import { type FormEvent, useEffect, useState, useSyncExternalStore } from "react"
import { useLocation } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { answer, type ConfirmQuestion, dialogStore, type Question, type TextQuestion } from "@/lib/dialogs"

function Confirm({ question: q }: { question: ConfirmQuestion }) {
    return (
        <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" autoFocus={q.destructive} onClick={() => answer(null)}>{q.cancel ?? "Cancel"}</Button>
            <Button type="button" variant={q.destructive ? "destructive" : "default"} autoFocus={!q.destructive} onClick={() => answer("yes")}>{q.action}</Button>
        </div>
    )
}

function AskText({ question: q }: { question: TextQuestion }) {
    const [value, setValue] = useState(q.value ?? "")
    const typed = value.trim()
    const ready = q.mustMatch !== undefined ? typed === q.mustMatch : q.optional || typed !== ""
    const submit = (e: FormEvent) => {
        e.preventDefault()
        if (ready) answer(typed)
    }
    return (
        <form className="space-y-5" onSubmit={submit}>
            <div className="space-y-2">
                <label htmlFor="dialog-text" className="block break-words text-sm font-medium">{q.label}</label>
                <Input id="dialog-text" value={value} maxLength={q.maxLength} autoFocus autoComplete="off" onFocus={(e) => e.target.select()} onChange={(e) => setValue(e.target.value)} />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => answer(null)}>Cancel</Button>
                <Button type="submit" variant={q.destructive ? "destructive" : "default"} disabled={!ready}>{q.action}</Button>
            </div>
        </form>
    )
}

// Back to where the keyboard was, unless the answer already moved it, such as into the editor
function giveFocusBack(event: Event, { returnTo }: Question) {
    event.preventDefault()
    const now = document.activeElement
    if ((!now || now === document.body) && returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus()
}

/** Draws the questions asked with `confirm` and `askText`. */
export default function Dialogs() {
    const question = useSyncExternalStore(dialogStore.subscribe, dialogStore.get)
    const { key } = useLocation()
    // Leaving the page means no, so nothing is deleted after the student has moved on
    useEffect(() => () => answer(null), [key])

    if (!question) return null
    const q = question.confirm ?? question.text
    return (
        <Dialog key={question.id} open={question.open} onOpenChange={(open) => { if (!open) answer(null) }}>
            <DialogContent role={question.confirm ? "alertdialog" : "dialog"} onCloseAutoFocus={(e) => giveFocusBack(e, question)}
                           {...(q.description ? {} : { "aria-describedby": undefined })}>
                <div className="space-y-2">
                    <DialogTitle>{q.title}</DialogTitle>
                    {q.description ? <DialogDescription>{q.description}</DialogDescription> : null}
                </div>
                {question.confirm ? <Confirm question={question.confirm} /> : <AskText question={question.text} />}
            </DialogContent>
        </Dialog>
    )
}
