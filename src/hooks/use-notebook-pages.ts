import { useEffect, useState } from "react"

import { getErrorMessage } from "@/lib/errors"
import { NOTEBOOK_UPDATED_EVENT } from "@/lib/events"
import { savesLanded } from "@/lib/pageSaver"
import NotebookService from "@/services/notebookService"
import type { NotebookPageSummary } from "@/types/type.ts"

/** Every page in the current workspace, kept fresh as pages change. */
export function useNotebookPages() {
    const [pages, setPages] = useState<NotebookPageSummary[] | null>(null)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        let latest = 0
        const load = async () => {
            const request = ++latest
            try {
                await savesLanded()
                const next = await NotebookService.list()
                if (request !== latest) return
                setPages(next)
                setError(null)
            } catch (err) {
                if (request === latest) setError(getErrorMessage(err, "Your notebook couldn't be loaded."))
            }
        }
        void load()
        window.addEventListener(NOTEBOOK_UPDATED_EVENT, load)
        return () => {
            latest = -1
            window.removeEventListener(NOTEBOOK_UPDATED_EVENT, load)
        }
    }, [])

    return { pages, error }
}
