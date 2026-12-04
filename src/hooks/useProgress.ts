import { useCallback, useEffect, useState } from "react"

import { PROGRESS_UPDATED_EVENT } from "@/lib/progress"
import ProgressService from "@/services/progressService"
import type { Progress } from "@/types/type.ts"

/** The learner's cultivation progress, kept fresh whenever a study action reports a change. */
export function useProgress() {
    const [progress, setProgress] = useState<Progress | null>(null)
    const [error, setError] = useState(false)

    const reload = useCallback(() => {
        ProgressService.get()
            .then((p) => {
                setProgress(p)
                setError(false)
            })
            .catch(() => setError(true))
    }, [])

    useEffect(() => {
        reload()
        const onUpdate = (event: Event) => {
            const detail = (event as CustomEvent<Progress | undefined>).detail
            if (detail) {
                setProgress(detail)
            } else {
                reload()
            }
        }
        window.addEventListener(PROGRESS_UPDATED_EVENT, onUpdate)
        return () => window.removeEventListener(PROGRESS_UPDATED_EVENT, onUpdate)
    }, [reload])

    return { progress, error, reload, setProgress }
}
