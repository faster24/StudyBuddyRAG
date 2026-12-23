import { useEffect, useState } from "react"

import { USAGE_UPDATED_EVENT } from "@/lib/events"
import { cn } from "@/lib/utils"
import UsageService from "@/services/usageService"
import type { UsageTask, UsageToday } from "@/types/type.ts"

const NOUNS: Record<UsageTask, [string, string]> = {
    chat: ["message", "messages"],
    flashcards: ["flashcard set", "flashcard sets"],
    quizzes: ["quiz", "quizzes"],
    notebook: ["AI request", "AI requests"],
    mail: ["mail request", "mail requests"],
    mail_check: ["mail check", "mail checks"],
    upload: ["upload", "uploads"],
}

// "38 messages left today" for one daily allowance. Hidden for admins and if the count can't load.
export default function UsageLeft({ task, className }: { task: UsageTask; className?: string }) {
    const [usage, setUsage] = useState<UsageToday | null>(null)

    useEffect(() => {
        const load = () => UsageService.today().then(setUsage, () => setUsage(null))
        void load()
        window.addEventListener(USAGE_UPDATED_EVENT, load)
        return () => window.removeEventListener(USAGE_UPDATED_EVENT, load)
    }, [])

    if (!usage || usage.unlimited) {
        return null
    }
    const left = Math.max(0, usage[task].limit - usage[task].used)
    const [one, many] = NOUNS[task]
    return (
        <p className={cn("text-xs", left === 0 ? "text-destructive" : "text-muted-foreground", className)} aria-live="polite">
            {left === 0 ? `No ${many} left today. Resets at midnight.` : `${left} ${left === 1 ? one : many} left today`}
        </p>
    )
}
