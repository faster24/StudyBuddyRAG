import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import HomeworkRow from "@/components/classroom/HomeworkRow"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { dueSoon } from "@/lib/classroom"
import { CLASSROOM_UPDATED_EVENT } from "@/lib/events"
import ClassroomService from "@/services/classroomService"
import type { Homework } from "@/types/type.ts"

/** Homework that needs attention. Shows nothing without any, or when Google Classroom isn't connected. */
export default function DueSoon() {
    const [homework, setHomework] = useState<Homework[]>([])

    useEffect(() => {
        let active = true
        const load = () => void ClassroomService.homework().then((all) => active && setHomework(dueSoon(all, Date.now())), () => null)
        load()
        window.addEventListener(CLASSROOM_UPDATED_EVENT, load)
        return () => {
            active = false
            window.removeEventListener(CLASSROOM_UPDATED_EVENT, load)
        }
    }, [])

    if (!homework.length) return null
    return (
        <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 space-y-0 pb-3">
                <CardTitle>Due soon</CardTitle>
                <Button asChild variant="ghost" size="sm"><Link to="/classroom">View all</Link></Button>
            </CardHeader>
            <CardContent>
                <ul className="divide-y">{homework.map((h) => <HomeworkRow key={h.id} homework={h} />)}</ul>
            </CardContent>
        </Card>
    )
}
