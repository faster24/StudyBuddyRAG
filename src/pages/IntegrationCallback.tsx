import { useEffect, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { getErrorMessage } from "@/lib/errors"
import IntegrationService from "@/services/integrationService"
import type { ClassroomConnection, Integration } from "@/types/type.ts"

// Google's answer works once, and this page can mount twice (strict mode, a workspace loading), so both share one request
let finishing: { state: string; result: Promise<Integration | ClassroomConnection> } | null = null

const finish = (state: string, code: string) => {
    if (finishing?.state !== state) finishing = { state, result: IntegrationService.finish(state, code) }
    return finishing.result
}

export default function IntegrationCallback() {
    const [params] = useSearchParams()
    const navigate = useNavigate()
    const [failed, setFailed] = useState<string | null>(null)
    const state = params.get("state")
    const code = params.get("code")

    useEffect(() => {
        if (!state || !code) return
        let stopped = false
        finish(state, code).then((connected) => {
            if (stopped) return
            toast.success(`Connected ${connected.address}`)
            // Replaced, so Back doesn't return to a used link
            void navigate("/integrations", { replace: true })
        }, (err) => {
            if (!stopped) setFailed(getErrorMessage(err, "We couldn't connect your Google account."))
        })
        return () => { stopped = true }
    }, [state, code, navigate])

    const error = failed ?? (state && code ? null : "Nothing was connected, and nothing has changed.")
    return (
        <main className="w-full space-y-6">
            {error ? (
                <Alert>
                    <AlertTitle>Not connected</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{error}</p>
                        <Button asChild variant="outline" size="sm"><Link to="/integrations" replace>Back to Integrations</Link></Button>
                    </AlertDescription>
                </Alert>
            ) : (
                <p role="status" className="flex items-center gap-2 text-sm"><Spinner className="h-4 w-4" /> Connecting to Google...</p>
            )}
        </main>
    )
}
