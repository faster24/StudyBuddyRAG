import { type FormEvent, useCallback, useEffect, useState } from "react"
import { Settings2 } from "@/lib/icons"
import { toast } from "sonner"

import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { getErrorMessage } from "@/lib/errors"
import { PROFILE_UPDATED_EVENT } from "@/lib/events"
import AuthService from "@/services/authService"
import ChatService from "@/services/chatService"
import type { LlmProvider, LlmProvidersResponse, LlmTestResponse, User } from "@/types/type.ts"

const MAX_NAME_LENGTH = 100

const PROVIDER_LABELS: Record<LlmProvider, string> = {
    claude: "Claude Code",
    codex: "OpenAI Codex",
    gemini: "Gemini CLI",
}

function AiProviderCard({ onUserChange }: { onUserChange: (user: User) => void }) {
    const [status, setStatus] = useState<LlmProvidersResponse | null>(null)
    const [statusError, setStatusError] = useState<string | null>(null)
    const [isSaving, setIsSaving] = useState(false)
    const [isTesting, setIsTesting] = useState(false)
    const [testResult, setTestResult] = useState<LlmTestResponse | null>(null)

    const loadStatus = useCallback(async () => {
        try {
            setStatusError(null)
            setStatus(await ChatService.listProviders())
        } catch (err) {
            setStatusError(getErrorMessage(err, "Couldn't check which AI tools are installed."))
        }
    }, [])

    useEffect(() => {
        void loadStatus()
    }, [loadStatus])

    const selected = status?.active ?? null

    const handleSelect = async (provider: LlmProvider) => {
        if (provider === selected || isSaving) {
            return
        }
        try {
            setIsSaving(true)
            setTestResult(null)
            onUserChange(await AuthService.updateProfile({ llm_provider: provider }))
            await loadStatus()
            toast.success(`Using ${PROVIDER_LABELS[provider]}`)
        } catch (err) {
            toast.error(getErrorMessage(err, "Failed to change AI provider"))
        } finally {
            setIsSaving(false)
        }
    }

    const handleTest = async () => {
        if (!selected) {
            return
        }
        try {
            setIsTesting(true)
            setTestResult(await ChatService.testProvider(selected))
        } catch (err) {
            setTestResult({ ok: false, message: getErrorMessage(err, "Connection test failed.") })
        } finally {
            setIsTesting(false)
        }
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>AI provider</CardTitle>
                <CardDescription>
                    Flashcards, quizzes and the AI tutor use your own plan through an AI tool logged in on this computer.
                </CardDescription>
            </CardHeader>
            <CardContent className="max-w-md space-y-4">
                {statusError ? (
                    <Alert variant="destructive">
                        <AlertDescription>{statusError}</AlertDescription>
                    </Alert>
                ) : null}
                {!status && !statusError ? <Skeleton className="h-24 w-full" /> : null}

                {status ? (
                    <fieldset className="space-y-2" disabled={isSaving}>
                        <legend className="sr-only">AI provider</legend>
                        {status.providers.map(({ id, installed }) => (
                            <label
                                key={id}
                                className="flex items-center gap-3 rounded-md border p-3 text-sm has-[:disabled]:opacity-60"
                            >
                                <input
                                    type="radio"
                                    name="llm-provider"
                                    value={id}
                                    checked={selected === id}
                                    disabled={!installed}
                                    onChange={() => void handleSelect(id)}
                                />
                                <span className="flex-1 font-medium">{PROVIDER_LABELS[id]}</span>
                                <Badge variant={installed ? "secondary" : "outline"}>
                                    {installed ? "Installed" : "Not installed"}
                                </Badge>
                            </label>
                        ))}
                    </fieldset>
                ) : null}

                {status && !selected ? (
                    <p className="text-sm text-muted-foreground">
                        No AI tool found. Install Claude Code, Codex or Gemini CLI on this computer.
                    </p>
                ) : null}

                {selected ? (
                    <Button type="button" variant="outline" onClick={() => void handleTest()} disabled={isTesting}>
                        {isTesting ? <Spinner className="h-4 w-4" /> : null}
                        {isTesting ? "Testing..." : "Test connection"}
                    </Button>
                ) : null}

                {testResult ? (
                    <Alert variant={testResult.ok ? "default" : "destructive"} role="status">
                        <AlertTitle>{testResult.ok ? "Connected" : "Not connected"}</AlertTitle>
                        <AlertDescription>
                            {testResult.ok && selected ? `${PROVIDER_LABELS[selected]} is ready.` : testResult.message}
                        </AlertDescription>
                    </Alert>
                ) : null}
            </CardContent>
        </Card>
    )
}

export default function Settings() {
    const [user, setUser] = useState<User | null>(null)
    const [displayName, setDisplayName] = useState("")
    const [isLoading, setIsLoading] = useState(true)
    const [isSaving, setIsSaving] = useState(false)
    const [loadError, setLoadError] = useState<string | null>(null)

    const loadUser = useCallback(async () => {
        try {
            setIsLoading(true)
            setLoadError(null)
            const currentUser = await AuthService.getCurrentUser()
            setUser(currentUser)
            setDisplayName(currentUser.display_name ?? "")
        } catch (err) {
            setLoadError(getErrorMessage(err, "We couldn't load your account."))
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        void loadUser()
    }, [loadUser])

    const trimmedName = displayName.trim()
    const hasChanges = user !== null && trimmedName !== (user.display_name ?? "")

    const handleSave = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (!hasChanges || isSaving) {
            return
        }
        try {
            setIsSaving(true)
            const updated = await AuthService.updateProfile({ display_name: trimmedName || null })
            setUser(updated)
            setDisplayName(updated.display_name ?? "")
            window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT))
            toast.success("Profile updated")
        } catch (err) {
            toast.error(getErrorMessage(err, "Failed to update profile"))
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <main className="w-full space-y-6">
            <PageHeader
                icon={Settings2}
                title="Inner Chamber"
                hint="Settings"
                description="Manage your profile and AI provider."
            />

            {loadError ? (
                <Alert variant="destructive">
                    <AlertTitle>Account unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{loadError}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void loadUser()}>
                            Retry
                        </Button>
                    </AlertDescription>
                </Alert>
            ) : null}

            <Card>
                <CardHeader>
                    <CardTitle>Profile</CardTitle>
                    <CardDescription>Your display name is shown across StudyBuddy.</CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="space-y-3">
                            <Skeleton className="h-5 w-48" />
                            <Skeleton className="h-9 w-full max-w-md" />
                        </div>
                    ) : null}

                    {!isLoading && user ? (
                        <form className="max-w-md space-y-4" onSubmit={handleSave}>
                            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm">
                                <dt className="text-muted-foreground">Email</dt>
                                <dd className="break-all">{user.email}</dd>
                                <dt className="text-muted-foreground">Role</dt>
                                <dd>
                                    <Badge variant="secondary" className="capitalize">{user.role ?? "student"}</Badge>
                                </dd>
                            </dl>

                            <label htmlFor="settings-display-name" className="block space-y-2 text-sm font-medium">
                                Display name
                                <Input
                                    id="settings-display-name"
                                    value={displayName}
                                    onChange={(event) => setDisplayName(event.target.value)}
                                    placeholder="How should we call you?"
                                    maxLength={MAX_NAME_LENGTH}
                                />
                            </label>

                            <Button type="submit" disabled={!hasChanges || isSaving}>
                                {isSaving ? <Spinner className="h-4 w-4" /> : null}
                                {isSaving ? "Saving..." : "Save changes"}
                            </Button>
                        </form>
                    ) : null}
                </CardContent>
            </Card>

            {!isLoading && user ? <AiProviderCard onUserChange={setUser} /> : null}
        </main>
    )
}
