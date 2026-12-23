import { useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { MAIL_UPDATED_EVENT } from "@/lib/events"
import MailService from "@/services/mailService"

const CHECK_EVERY = 30 * 60_000

// Looks for important events in new mail while StudyBuddy is open. Does nothing unless Gmail is connected
export function useMailCheck() {
    const navigate = useNavigate()
    const go = useRef(navigate)
    useEffect(() => { go.current = navigate }, [navigate])

    useEffect(() => {
        let stopped = false
        const check = async () => {
            // Errors stay quiet here: the Mail page shows them when the student looks
            const found = await MailService.check(false).catch(() => 0)
            if (!found || stopped) return
            window.dispatchEvent(new Event(MAIL_UPDATED_EVENT))
            toast(`${found} ${found === 1 ? "thing" : "things"} found in your mail`, {
                duration: 20_000, action: { label: "Open mail", onClick: () => void go.current("/mail") },
            })
        }
        void check()
        const every = window.setInterval(() => void check(), CHECK_EVERY)
        return () => {
            stopped = true
            window.clearInterval(every)
        }
    }, [])
}
