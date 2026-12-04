import { toast } from "sonner"

import type { ProgressChange } from "@/types/type.ts"

// Sent with study actions so daily missions and streaks follow the learner's own calendar day
export const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone

// detail: the fresh Progress, so listeners update without refetching
export const PROGRESS_UPDATED_EVENT = "studybuddy:progress-updated"
// detail: the new Realm, shown as a full-screen breakthrough
export const BREAKTHROUGH_EVENT = "studybuddy:breakthrough"

const SLOT_LABEL: Record<string, string> = {
    robe: "robe", weapon: "weapon", head: "headwear", frame: "frame", aura: "aura",
}

const titleCase = (id: string) => id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())

/** Announce what a study action earned: Qi, missions, loot and unlocks, then a breakthrough if any. */
export function celebrate(change: ProgressChange | null | undefined) {
    if (!change) {
        return
    }
    window.dispatchEvent(new CustomEvent(PROGRESS_UPDATED_EVENT, { detail: change.progress }))

    for (const mission of change.missions) {
        toast.success(`Sect mission complete: ${mission.title}`, { description: `+${mission.xp} Qi` })
    }
    for (const badge of change.badges) {
        toast.success(`Loot earned: ${badge.name}`)
    }
    for (const item of change.unlocked) {
        toast(`Unlocked: ${titleCase(item.id)} ${SLOT_LABEL[item.slot]}`, { description: "Equip it in the Wardrobe." })
    }
    if (change.xp_gained > 0 && change.missions.length === 0) {
        toast(`+${change.xp_gained} Qi`)
    }
    if (change.breakthrough) {
        const realm = change.breakthrough
        // A beat later, so the action's own result (e.g. "Victory!") is seen before the cutscene covers it
        window.setTimeout(() => window.dispatchEvent(new CustomEvent(BREAKTHROUGH_EVENT, { detail: realm })), 1200)
    }
}
