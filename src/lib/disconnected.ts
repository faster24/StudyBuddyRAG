import { toast } from "sonner"

import type { Disconnected } from "@/types/type.ts"

/** Says what disconnecting a Google service did, and what's left for the student to do. */
export function sayDisconnected(name: string, { revoked, shared }: Disconnected) {
    if (revoked) return void toast.success(`${name} disconnected`)
    if (shared) return void toast.success(`${name} disconnected`, {
        duration: 15_000, description: "Google still lists StudyBuddy, because your other Google service here uses the same account.",
    })
    toast.warning("Disconnected here, but Google couldn't be told", {
        duration: 30_000, description: "Remove StudyBuddy in your Google account too.",
        action: { label: "Open Google", onClick: () => window.open("https://myaccount.google.com/connections", "_blank", "noopener") },
    })
}
