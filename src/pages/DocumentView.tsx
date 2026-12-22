import { useEffect, useRef, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { ArrowLeft, FileText } from "lucide-react"

import SaveFavoriteButton from "@/components/notebook/SaveFavoriteButton"
import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useSavedFavorites } from "@/hooks/use-saved-favorites"
import { getErrorMessage } from "@/lib/errors"
import { cn } from "@/lib/utils"
import DocumentService from "@/services/documentService"
import type { DocumentChunk } from "@/types/type.ts"

// The stored text of one document, opened at the cited passage (originals aren't kept, so this is the text the tutor used)
export default function DocumentView() {
    const { docId = "" } = useParams()
    const [params] = useSearchParams()
    const target = params.get("chunk") === null ? null : Number(params.get("chunk"))
    const [filename, setFilename] = useState<string | null>(null)
    const [chunks, setChunks] = useState<DocumentChunk[] | null>(null)
    const [error, setError] = useState<string | null>(null)
    const saved = useSavedFavorites()
    const targetRef = useRef<HTMLElement | null>(null)

    useEffect(() => {
        let active = true
        Promise.all([DocumentService.getById(docId), DocumentService.getChunks(docId)])
            .then(([doc, data]) => {
                if (!active) return
                setFilename(doc.document.filename)
                setChunks(data.chunks)
            })
            .catch((err) => active && setError(getErrorMessage(err, "This document isn't available.")))
        return () => {
            active = false
        }
    }, [docId])

    useEffect(() => {
        targetRef.current?.scrollIntoView({ block: "center" })
        targetRef.current?.focus({ preventScroll: true })
    }, [chunks])

    return (
        <main className="mx-auto w-full max-w-3xl space-y-6">
            <PageHeader
                icon={FileText}
                title={filename ?? "Document"}
                description="The text StudyBuddy read from this file. The cited passage is highlighted."
                actions={
                    <Button asChild variant="outline" size="sm">
                        <Link to="/knowledge-base"><ArrowLeft className="size-4" /> Knowledge Base</Link>
                    </Button>
                }
            />

            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Can't open this document</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            ) : chunks === null ? (
                <Skeleton className="h-96 w-full rounded-xl" />
            ) : (
                <ol className="space-y-3">
                    {chunks.map((chunk, i) => {
                        const isTarget = chunk.chunk_index === target
                        const newPage = chunk.page && chunk.page !== chunks[i - 1]?.page
                        return (
                            <li key={chunk.chunk_index} className="space-y-2">
                                {newPage ? <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Page {chunk.page}</p> : null}
                                <section
                                    ref={isTarget ? targetRef : undefined}
                                    tabIndex={isTarget ? -1 : undefined}
                                    aria-label={isTarget ? "Cited passage" : undefined}
                                    className={cn(
                                        "whitespace-pre-wrap rounded-lg p-3 text-sm leading-relaxed focus-visible:outline-none",
                                        isTarget ? "border border-primary/50 bg-primary/10 ring-2 ring-primary/30" : "text-muted-foreground",
                                    )}
                                >
                                    {chunk.content}
                                </section>
                                <SaveFavoriteButton
                                    item={{ doc_id: docId, chunk_index: chunk.chunk_index }}
                                    favoriteId={saved?.get(`passage:${docId}:${chunk.chunk_index}`)}
                                />
                            </li>
                        )
                    })}
                </ol>
            )}
        </main>
    )
}
