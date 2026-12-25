import { useCallback, useEffect, useState } from "react"

import ClassroomIntegration from "@/components/integrations/ClassroomIntegration"
import GmailIntegration from "@/components/integrations/GmailIntegration"
import ObsidianIntegration from "@/components/integrations/ObsidianIntegration"
import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getErrorMessage } from "@/lib/errors"
import IntegrationService from "@/services/integrationService"
import type { Integrations as Connections } from "@/types/type.ts"

export default function Integrations() {
    const [items, setItems] = useState<Connections | null>(null)
    const [error, setError] = useState<string | null>(null)

    const load = useCallback(() => IntegrationService.list().then((found) => {
        setItems(found)
        setError(null)
    }, (err) => setError(getErrorMessage(err, "We couldn't load your Google connections."))), [])
    useEffect(() => { void load() }, [load])

    return (
        <main className="w-full space-y-6">
            <PageHeader title="Integrations" description="Connect other services to StudyBuddy, and choose what it may do." />
            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Google services unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{error}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            ) : null}
            <ul className="grid gap-4 sm:grid-cols-[repeat(auto-fill,20rem)]">
                {!items && !error ? <li><Skeleton className="h-36 w-full rounded-xl" /></li> : null}
                {items ? (
                    <>
                        <GmailIntegration gmail={items.gmail} onChange={(gmail) => { if (gmail) setItems({ ...items, gmail }); else void load() }} />
                        <ClassroomIntegration classroom={items.classroom} onChange={() => void load()} />
                    </>
                ) : null}
                <ObsidianIntegration />
            </ul>
        </main>
    )
}
