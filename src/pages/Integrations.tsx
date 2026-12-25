import { useCallback, useEffect, useState } from "react"

import GmailIntegration from "@/components/integrations/GmailIntegration"
import ObsidianIntegration from "@/components/integrations/ObsidianIntegration"
import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getErrorMessage } from "@/lib/errors"
import IntegrationService from "@/services/integrationService"
import type { Integration } from "@/types/type.ts"

export default function Integrations() {
    const [items, setItems] = useState<Integration[] | null>(null)
    const [error, setError] = useState<string | null>(null)

    const load = useCallback(() => IntegrationService.list().then((found) => {
        setItems(found)
        setError(null)
    }, (err) => setError(getErrorMessage(err, "We couldn't load your Gmail connection."))), [])
    useEffect(() => { void load() }, [load])

    return (
        <main className="w-full space-y-6">
            <PageHeader title="Integrations" description="Connect other services to StudyBuddy, and choose what it may do." />
            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Gmail unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{error}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            ) : null}
            <ul className="grid gap-4 sm:grid-cols-[repeat(auto-fill,20rem)]">
                {!items && !error ? <li><Skeleton className="h-36 w-full rounded-xl" /></li> : null}
                {items?.map((item) => (
                    <GmailIntegration key={item.provider} gmail={item}
                                      onChange={(next) => { if (next) setItems([next]); else void load() }} />
                ))}
                <ObsidianIntegration />
            </ul>
        </main>
    )
}
