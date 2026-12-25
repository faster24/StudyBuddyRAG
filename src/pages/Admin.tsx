import { type FormEvent, useCallback, useEffect, useState } from "react"
import type { AxiosError } from "axios"
import { Navigate } from "react-router-dom"
import { toast } from "sonner"

import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { confirm } from "@/lib/dialogs"
import { getErrorMessage } from "@/lib/errors"
import AdminService from "@/services/adminService"
import type { AdminOverview, AdminUserRow, InviteCode } from "@/types/type.ts"

const usd = (value: number) => `$${value.toFixed(2)}`
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })

function inviteStatus(invite: InviteCode): { label: string; muted: boolean } {
    if (invite.disabled) return { label: "Disabled", muted: true }
    if (invite.expires_at && new Date(invite.expires_at) <= new Date()) return { label: "Expired", muted: true }
    if (invite.used >= invite.max_uses) return { label: "Full", muted: true }
    return { label: "Active", muted: false }
}

export default function Admin() {
    const [overview, setOverview] = useState<AdminOverview | null>(null)
    const [invites, setInvites] = useState<InviteCode[]>([])
    const [users, setUsers] = useState<AdminUserRow[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [forbidden, setForbidden] = useState(false)
    const [busy, setBusy] = useState<string | null>(null)

    const [newCode, setNewCode] = useState("")
    const [maxUses, setMaxUses] = useState(30)
    const [expiresOn, setExpiresOn] = useState("")

    const load = useCallback(async () => {
        try {
            setLoadError(null)
            const [o, i, u] = await Promise.all([AdminService.overview(), AdminService.invites(), AdminService.users()])
            setOverview(o)
            setInvites(i)
            setUsers(u)
        } catch (err) {
            if ((err as AxiosError).response?.status === 403) {
                setForbidden(true)
            } else {
                setLoadError(getErrorMessage(err, "We couldn't load the admin data."))
            }
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        void load()
    }, [load])

    // Runs one admin action, then reloads everything so totals stay consistent
    const run = async (key: string, action: () => Promise<unknown>, success: string) => {
        try {
            setBusy(key)
            await action()
            toast.success(success)
            await load()
        } catch (err) {
            toast.error(getErrorMessage(err, "That didn't work. Please try again."))
        } finally {
            setBusy(null)
        }
    }

    const handleCreateInvite = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        void run("create", async () => {
            const created = await AdminService.createInvite({
                code: newCode.trim() || undefined,
                max_uses: maxUses,
                // End of the chosen day in the admin's timezone
                expires_at: expiresOn ? new Date(`${expiresOn}T23:59:59`).toISOString() : undefined,
            })
            setNewCode("")
            setExpiresOn("")
            return created
        }, "Invite code created")
    }

    if (forbidden) {
        return <Navigate to="/dashboard" replace />
    }

    const spendRatio = overview && overview.cap > 0 ? Math.min(1, overview.spend_today / overview.cap) : 0

    return (
        <main className="w-full space-y-6">
            <PageHeader title="Admin" description="Beta spend, invite codes and users." />

            {loadError ? (
                <Alert variant="destructive">
                    <AlertTitle>Admin data unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{loadError}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            ) : null}

            <Card>
                <CardHeader>
                    <CardTitle>Today</CardTitle>
                    <CardDescription>AI spend resets at midnight UTC. Reaching the cap pauses AI for everyone.</CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading || !overview ? (
                        <Skeleton className="h-16 w-full max-w-lg" />
                    ) : (
                        <div className="flex flex-wrap items-center gap-6">
                            <div className="min-w-56 space-y-2">
                                <p className="text-sm">
                                    <span className="text-2xl font-semibold tabular-nums">{usd(overview.spend_today)}</span>
                                    <span className="text-muted-foreground"> / {usd(overview.cap)} cap</span>
                                </p>
                                <div
                                    className="h-2 w-full overflow-hidden rounded-full bg-muted"
                                    role="meter"
                                    aria-label="AI spend today against the daily cap"
                                    aria-valuemin={0}
                                    aria-valuemax={overview.cap}
                                    aria-valuenow={overview.spend_today}
                                >
                                    <div
                                        className={spendRatio >= 1 ? "h-full bg-destructive" : "h-full bg-primary"}
                                        style={{ width: `${spendRatio * 100}%` }}
                                    />
                                </div>
                            </div>
                            <p className="text-sm">
                                <span className="text-2xl font-semibold tabular-nums">{overview.active_users_today}</span>
                                <span className="text-muted-foreground"> active users</span>
                            </p>
                            <div className="flex items-center gap-3">
                                {overview.paused ? <Badge variant="destructive">AI paused</Badge> : null}
                                <Button
                                    type="button"
                                    variant={overview.paused ? "default" : "outline"}
                                    disabled={busy === "pause"}
                                    onClick={() => void run(
                                        "pause",
                                        () => AdminService.setPaused(!overview.paused),
                                        overview.paused ? "AI resumed" : "AI paused for everyone",
                                    )}
                                >
                                    {busy === "pause" ? <Spinner className="h-4 w-4" /> : null}
                                    {overview.paused ? "Resume AI" : "Pause AI for everyone"}
                                </Button>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Invite codes</CardTitle>
                    <CardDescription>New accounts need a code. Leave the code blank to generate one.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                    <form className="flex flex-wrap items-end gap-3" onSubmit={handleCreateInvite}>
                        <label htmlFor="invite-code" className="space-y-2 text-sm font-medium">
                            Code (optional)
                            <Input id="invite-code" value={newCode} onChange={(e) => setNewCode(e.target.value)}
                                   placeholder="BETA-UNI1" maxLength={40} className="w-44" />
                        </label>
                        <label htmlFor="invite-max" className="space-y-2 text-sm font-medium">
                            Sign-ups allowed
                            <Input id="invite-max" type="number" min={1} max={10000} value={maxUses}
                                   onChange={(e) => setMaxUses(e.target.valueAsNumber)} className="w-32" required />
                        </label>
                        <label htmlFor="invite-expires" className="space-y-2 text-sm font-medium">
                            Expires (optional)
                            <Input id="invite-expires" type="date" value={expiresOn}
                                   onChange={(e) => setExpiresOn(e.target.value)} className="w-44" />
                        </label>
                        <Button type="submit" disabled={busy === "create" || !Number.isInteger(maxUses) || maxUses < 1}>
                            {busy === "create" ? <Spinner className="h-4 w-4" /> : null}
                            New code
                        </Button>
                    </form>

                    {isLoading ? <Skeleton className="h-20 w-full" /> : invites.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No invite codes yet.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="text-left text-muted-foreground">
                                    <tr className="border-b">
                                        <th scope="col" className="py-2 pr-4 font-medium">Code</th>
                                        <th scope="col" className="py-2 pr-4 font-medium">Used</th>
                                        <th scope="col" className="py-2 pr-4 font-medium">Expires</th>
                                        <th scope="col" className="py-2 pr-4 font-medium">Status</th>
                                        <th scope="col" className="py-2 font-medium"><span className="sr-only">Actions</span></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {invites.map((invite) => {
                                        const state = inviteStatus(invite)
                                        return (
                                            <tr key={invite.code} className="border-b last:border-0">
                                                <td className="py-2 pr-4 font-mono">{invite.code}</td>
                                                <td className="py-2 pr-4 tabular-nums">{invite.used} / {invite.max_uses}</td>
                                                <td className="py-2 pr-4">{invite.expires_at ? shortDate(invite.expires_at) : "No expiry"}</td>
                                                <td className="py-2 pr-4">
                                                    <Badge variant={state.muted ? "outline" : "secondary"}>{state.label}</Badge>
                                                </td>
                                                <td className="py-2 text-right">
                                                    {!invite.disabled ? (
                                                        <Button type="button" variant="outline" size="sm" disabled={busy === invite.code}
                                                                onClick={() => void run(invite.code, () => AdminService.disableInvite(invite.code), `${invite.code} disabled`)}>
                                                            Disable
                                                        </Button>
                                                    ) : null}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Users</CardTitle>
                    <CardDescription>Last 7 days, heaviest spend first. Sets are flashcard sets plus quizzes.</CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? <Skeleton className="h-32 w-full" /> : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="text-left text-muted-foreground">
                                    <tr className="border-b">
                                        <th scope="col" className="py-2 pr-4 font-medium">User</th>
                                        <th scope="col" className="py-2 pr-4 font-medium">Code</th>
                                        <th scope="col" className="py-2 pr-4 text-right font-medium">Messages</th>
                                        <th scope="col" className="py-2 pr-4 text-right font-medium">Sets</th>
                                        <th scope="col" className="py-2 pr-4 text-right font-medium">Uploads</th>
                                        <th scope="col" className="py-2 pr-4 text-right font-medium">Spend</th>
                                        <th scope="col" className="py-2 font-medium"><span className="sr-only">Actions</span></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.map((row) => (
                                        <tr key={row.uid} className="border-b last:border-0">
                                            <td className="py-2 pr-4">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium">{row.display_name || row.email}</span>
                                                    {row.role === "admin" ? <Badge variant="secondary">Admin</Badge> : null}
                                                    {row.blocked ? <Badge variant="destructive">Blocked</Badge> : null}
                                                </div>
                                                {row.display_name ? <div className="text-xs text-muted-foreground">{row.email}</div> : null}
                                            </td>
                                            <td className="py-2 pr-4 font-mono text-xs">{row.invite_code ?? "—"}</td>
                                            <td className="py-2 pr-4 text-right tabular-nums">{row.messages}</td>
                                            <td className="py-2 pr-4 text-right tabular-nums">{row.sets}</td>
                                            <td className="py-2 pr-4 text-right tabular-nums">{row.uploads}</td>
                                            <td className="py-2 pr-4 text-right tabular-nums">{usd(row.spend)}</td>
                                            <td className="py-2 text-right">
                                                {row.role !== "admin" ? (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant={row.blocked ? "outline" : "destructive"}
                                                        disabled={busy === row.uid}
                                                        onClick={async () => {
                                                            const name = row.display_name || row.email
                                                            if (!row.blocked && !(await confirm({
                                                                title: `Block ${name}?`, description: "They'll be signed out and can't sign in again until unblocked.", action: "Block", destructive: true,
                                                            }))) {
                                                                return
                                                            }
                                                            void run(row.uid, () => AdminService.setBlocked(row.uid, !row.blocked),
                                                                row.blocked ? `${name} unblocked` : `${name} blocked`)
                                                        }}
                                                    >
                                                        {row.blocked ? "Unblock" : "Block"}
                                                    </Button>
                                                ) : null}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </main>
    )
}
