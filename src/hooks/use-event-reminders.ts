import { useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { dueReminders } from "@/lib/calendar"
import { CALENDAR_UPDATED_EVENT } from "@/lib/events"
import CalendarService from "@/services/calendarService"
import type { EventReminder } from "@/types/type.ts"

const SHOWN_KEY = "calendar_reminders_shown"
const HOUR = 3_600_000
const CHECK_EVERY = 5 * 60_000

// Several tabs see the same reminder; the first to claim it shows it
async function claim(reminders: EventReminder[]): Promise<EventReminder[]> {
    const take = () => {
        const old = Object.entries(JSON.parse(localStorage.getItem(SHOWN_KEY) ?? "{}") as Record<string, string>)
        const shown = Object.fromEntries(old.filter(([, at]) => Date.parse(at) > Date.now() - 48 * HOUR))
        const mine = reminders.filter((r) => !shown[r.key])
        for (const r of mine) shown[r.key] = r.at
        localStorage.setItem(SHOWN_KEY, JSON.stringify(shown))
        return mine
    }
    // Locks need a secure page; without them two tabs could, rarely, both show one
    return navigator.locks ? navigator.locks.request(SHOWN_KEY, take) : take()
}

const when = (r: EventReminder) => {
    const start = new Date(r.all_day ? `${r.day}T00:00` : r.starts_at)
    const day = start.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })
    return r.all_day ? `${day}, all day` : `${day}, ${start.toLocaleTimeString(undefined, { timeStyle: "short" })}`
}

function notify(r: EventReminder) {
    if (!("Notification" in window) || Notification.permission !== "granted") return
    try {
        const n = new Notification(r.title, { body: [when(r), r.location].filter(Boolean).join(" · "), tag: r.key })
        n.onclick = () => window.focus()
    } catch {
        // Chrome on Android allows these only from a service worker; the in-app message is still there
    }
}

// Shows event reminders while StudyBuddy is open, and once lists the ones missed in the last day
export function useEventReminders() {
    const navigate = useNavigate()
    const go = useRef(navigate)
    useEffect(() => { go.current = navigate }, [navigate])

    useEffect(() => {
        let timers: number[] = []
        let latest = 0
        let stopped = false

        const show = async (reminders: EventReminder[]) => {
            const { onTime, late } = dueReminders(await claim(reminders), Date.now())
            const action = { label: "Open calendar", onClick: () => void go.current("/calendar") }
            for (const r of onTime) {
                toast(r.title, { description: [when(r), r.location].filter(Boolean).join(" · "), duration: 60_000, action })
                notify(r)
            }
            if (late.length) {
                const names = late.slice(0, 3).map((r) => `${r.title} (${when(r)})`).join(", ")
                toast(late.length === 1 ? "You missed a reminder" : `You missed ${late.length} reminders`, {
                    description: late.length > 3 ? `${names} and ${late.length - 3} more` : names, duration: 60_000, action,
                })
            }
        }

        const check = async () => {
            const turn = ++latest
            const now = Date.now()
            const found = await CalendarService.reminders(new Date(now - 24 * HOUR), new Date(now + 2 * CHECK_EVERY)).catch(() => null)
            // Offline or an error: the timers already set stay, and the next check tries again
            if (!found || stopped || turn !== latest) return
            timers.forEach(window.clearTimeout)
            const { onTime, late, later } = dueReminders(found, Date.now())
            timers = later.map((r) => window.setTimeout(() => void show([r]), Date.parse(r.at) - Date.now()))
            if (onTime.length + late.length) await show([...late, ...onTime])
        }

        const onVisible = () => { if (document.visibilityState === "visible") void check() }
        const onChange = () => void check()
        void check()
        const every = window.setInterval(onChange, CHECK_EVERY)
        document.addEventListener("visibilitychange", onVisible)
        window.addEventListener(CALENDAR_UPDATED_EVENT, onChange)
        return () => {
            stopped = true
            timers.forEach(window.clearTimeout)
            window.clearInterval(every)
            document.removeEventListener("visibilitychange", onVisible)
            window.removeEventListener(CALENDAR_UPDATED_EVENT, onChange)
        }
    }, [])
}
