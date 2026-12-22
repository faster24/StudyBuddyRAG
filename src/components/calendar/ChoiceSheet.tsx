import { useCallback, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import type { ChangeScope } from "@/types/type.ts"

type Question = { title: string; description: string; choices: { value: string; label: string; destructive?: boolean }[] }
export type Ask = (question: Question) => Promise<string | null>

export const SCOPE_LABELS: Record<ChangeScope, string> = {
    this: "Only this one",
    following: "This and later ones",
    all: "All of them",
}

// Asks one question with a few answers; closing it answers null
export function useChoice(): { ask: Ask; sheet: React.ReactNode } {
    const [question, setQuestion] = useState<Question | null>(null)
    const answer = useRef<((value: string | null) => void) | null>(null)

    const ask = useCallback<Ask>((next) => new Promise((resolve) => {
        answer.current = resolve
        setQuestion(next)
    }), [])

    const done = (value: string | null) => {
        setQuestion(null)
        answer.current?.(value)
        answer.current = null
    }

    const sheet = (
        <Sheet open={question !== null} onOpenChange={(open) => { if (!open) done(null) }}>
            <SheetContent side="bottom" className="mx-auto max-h-[85dvh] max-w-md space-y-4 overflow-y-auto rounded-t-xl border-x">
                <SheetHeader>
                    <SheetTitle>{question?.title}</SheetTitle>
                    <SheetDescription>{question?.description}</SheetDescription>
                </SheetHeader>
                <div className="flex flex-col gap-2">
                    {question?.choices.map((c) => (
                        <Button key={c.value} type="button" variant="outline"
                                className={cn("h-auto whitespace-normal py-2", c.destructive && "text-destructive hover:text-destructive")}
                                onClick={() => done(c.value)}>
                            {c.label}
                        </Button>
                    ))}
                    <Button type="button" variant="ghost" onClick={() => done(null)}>Cancel</Button>
                </div>
            </SheetContent>
        </Sheet>
    )
    return { ask, sheet }
}
