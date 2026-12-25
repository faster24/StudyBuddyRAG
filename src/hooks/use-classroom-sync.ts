import { useEffect } from "react"

import { INTEGRATIONS_UPDATED_EVENT } from "@/lib/events"
import ClassroomService from "@/services/classroomService"

const CHECK_EVERY = 30 * 60_000

// Copies new homework while StudyBuddy is open. Does nothing unless Google Classroom is connected
export function useClassroomSync() {
    useEffect(() => {
        // Errors stay quiet here: the Classroom page shows them when the student looks
        const sync = () => void ClassroomService.sync(false).catch(() => null)
        sync()
        const every = window.setInterval(sync, CHECK_EVERY)
        window.addEventListener(INTEGRATIONS_UPDATED_EVENT, sync)
        return () => {
            window.clearInterval(every)
            window.removeEventListener(INTEGRATIONS_UPDATED_EVENT, sync)
        }
    }, [])
}
