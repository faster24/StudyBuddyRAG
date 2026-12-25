import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { RefreshCw } from "lucide-react"
import { toast } from "sonner"

import Attachments from "@/components/classroom/Attachments"
import HomeworkRow from "@/components/classroom/HomeworkRow"
import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { groupHomework, safeLink } from "@/lib/classroom"
import { getErrorMessage } from "@/lib/errors"
import { CLASSROOM_UPDATED_EVENT } from "@/lib/events"
import ClassroomService from "@/services/classroomService"
import IntegrationService from "@/services/integrationService"
import type { Announcement, ClassroomConnection, Homework } from "@/types/type.ts"

const GROUPS = [["todo", "To do"], ["missing", "Missing"], ["undated", "No due date"], ["done", "Handed in"]] as const

type Loaded = { connection: ClassroomConnection; homework: Homework[]; announcements: Announcement[] }

export default function Classroom() {
    const [data, setData] = useState<Loaded | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [isSyncing, setIsSyncing] = useState(false)

    const load = useCallback(async () => {
        try {
            const [{ classroom }, homework, announcements] = await Promise.all([
                IntegrationService.list(), ClassroomService.homework(), ClassroomService.announcements(),
            ])
            setData({ connection: classroom, homework, announcements })
            setError(null)
        } catch (err) {
            setError(getErrorMessage(err, "We couldn't load your classes."))
        }
    }, [])

    useEffect(() => {
        const refresh = () => void load()
        refresh()
        window.addEventListener(CLASSROOM_UPDATED_EVENT, refresh)
        return () => window.removeEventListener(CLASSROOM_UPDATED_EVENT, refresh)
    }, [load])

    const syncNow = async () => {
        try {
            setIsSyncing(true)
            const { synced, failed } = await ClassroomService.sync(true)
            if (!synced) toast("Already checking. New homework will appear here.")
            else if (failed) toast.warning(`${failed} ${failed === 1 ? "class" : "classes"} couldn't be checked. What you see there may be out of date.`)
            else toast("Up to date with Google Classroom")
        } catch (err) {
            toast.error(getErrorMessage(err, "We couldn't check Google Classroom."))
            void load() // it may need reconnecting
        } finally {
            setIsSyncing(false)
        }
    }

    const status = data?.connection.status
    const groups = groupHomework(data?.homework ?? [])
    return (
        <main className="mx-auto w-full max-w-3xl space-y-6">
            <PageHeader title="Classroom" description="Homework and announcements from your Google Classroom classes."
                        actions={status === "connected" ? (
                            <Button type="button" variant="outline" size="icon" className="size-10" disabled={isSyncing} onClick={() => void syncNow()}
                                    aria-label={isSyncing ? "Checking Google Classroom" : "Check Google Classroom now"} title="Check now">
                                <RefreshCw className={isSyncing ? "animate-spin" : undefined} aria-hidden="true" />
                            </Button>
                        ) : null} />

            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Classroom unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{error}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            ) : null}
            {!data && !error ? <Skeleton className="h-64 w-full rounded-xl" /> : null}

            {data && status !== "connected" ? (
                <Alert>
                    <AlertTitle>{status === "reconnect" ? "Google Classroom needs to be connected again" : "Google Classroom isn't connected"}</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>{status === "reconnect" ? "Google's permission has ended, so what you see here may be out of date."
                            : "Connect it to see your homework and due dates here and in your calendar."}</p>
                        <Button asChild size="sm"><Link to="/integrations">Open Integrations</Link></Button>
                    </AlertDescription>
                </Alert>
            ) : null}

            {data && status !== "disconnected" ? (
                <Tabs defaultValue="homework" className="space-y-6">
                    <TabsList>
                        <TabsTrigger value="homework">Homework</TabsTrigger>
                        <TabsTrigger value="announcements">Announcements</TabsTrigger>
                    </TabsList>
                    <TabsContent value="homework" className="space-y-4">
                        {!data.homework.length ? <p className="text-muted-foreground">No homework in your active classes.</p> : null}
                        {GROUPS.filter(([key]) => groups[key].length).map(([key, label]) => (
                            // Only what's still to do starts open; a term of old work can be long
                            <details key={key} open={key === "todo"} className="rounded-xl bg-card px-5 shadow-soft">
                                <summary className="rounded-sm py-4 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                                    {label} <span className="font-normal text-muted-foreground">({groups[key].length})</span>
                                </summary>
                                {key === "missing" ? (
                                    <p className="pb-2 text-sm text-muted-foreground">Past the due date and not handed in on Classroom. Work you gave in on paper shows here too.</p>
                                ) : null}
                                <ul className="divide-y border-t pb-1">{groups[key].map((h) => <HomeworkRow key={h.id} homework={h} details />)}</ul>
                            </details>
                        ))}
                    </TabsContent>
                    <TabsContent value="announcements">
                        {!data.connection.settings.announcements ? (
                            <p className="text-muted-foreground">Announcements are off. You can switch them on in <Link to="/integrations" className="text-primary underline-offset-4 hover:underline">Integrations</Link>.</p>
                        ) : !data.announcements.length ? <p className="text-muted-foreground">No announcements in the last 30 days.</p> : (
                            <ul className="space-y-4">
                                {data.announcements.map((a) => {
                                    const link = safeLink(a.link)
                                    return (
                                        <li key={a.id} className="space-y-3 rounded-xl bg-card p-5 shadow-soft">
                                            <p className="text-sm text-muted-foreground">
                                                <span className="font-medium text-foreground">{a.course}</span> · {new Date(a.posted_at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}
                                            </p>
                                            {a.text ? <p className="max-w-prose whitespace-pre-wrap break-words">{a.text}</p> : null}
                                            <Attachments files={a.files} />
                                            {link ? <a href={link} target="_blank" rel="noopener noreferrer" className="inline-block text-sm text-primary underline-offset-4 hover:underline">Open in Classroom</a> : null}
                                        </li>
                                    )
                                })}
                            </ul>
                        )}
                    </TabsContent>
                </Tabs>
            ) : null}
        </main>
    )
}
