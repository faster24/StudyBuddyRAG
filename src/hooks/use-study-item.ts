import { useCallback, useEffect, useState } from "react"

export type StudyItem<T> = { status: "loading" | "gone" | "failed" | "ready"; data: T | null; reload: () => void }

/**
 * A quiz or set of cards a page points at. "gone" only when the server says so: a lost connection must never
 * look like something the student deleted. `load` resolves to null when there's nothing left.
 */
export function useStudyItem<T>(id: string, load: (id: string) => Promise<T | null>): StudyItem<T> {
    const [tries, setTries] = useState(0)
    const [result, setResult] = useState<{ key: string; status: StudyItem<T>["status"]; data: T | null } | null>(null)
    const key = `${id}:${tries}`

    useEffect(() => {
        let active = true
        const finish = (status: StudyItem<T>["status"], data: T | null = null) => active && setResult({ key, status, data })
        if (!id) finish("gone")
        else load(id).then(
            (data) => finish(data ? "ready" : "gone", data),
            (err: { response?: { status?: number } }) => finish(err?.response?.status === 404 ? "gone" : "failed"),
        )
        return () => {
            active = false
        }
    }, [key, id, load])

    const reload = useCallback(() => setTries((n) => n + 1), [])
    return result?.key === key ? { status: result.status, data: result.data, reload } : { status: "loading", data: null, reload }
}
