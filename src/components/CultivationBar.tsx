import { cn } from "@/lib/utils"
import type { Realm } from "@/types/type.ts"

/** Qi progress through the current realm stage. */
export default function CultivationBar({ realm, className }: { realm: Realm; className?: string }) {
    const percent = realm.xp_for_stage ? Math.round((realm.xp_into_stage / realm.xp_for_stage) * 100) : 100
    return (
        <div
            role="progressbar"
            aria-label={`Qi toward the next stage of ${realm.name}`}
            aria-valuemin={0}
            aria-valuemax={realm.xp_for_stage}
            aria-valuenow={realm.xp_into_stage}
            className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
        >
            <div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${percent}%` }} />
        </div>
    )
}
