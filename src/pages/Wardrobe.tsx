import { useState } from "react"
import { Lock, Shirt } from "@/lib/icons"
import { toast } from "sonner"

import CultivationBar from "@/components/CultivationBar"
import Disciple from "@/components/Disciple"
import PageHeader from "@/components/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useProgress } from "@/hooks/useProgress"
import { getErrorMessage } from "@/lib/errors"
import { PROGRESS_UPDATED_EVENT } from "@/lib/progress"
import { cn } from "@/lib/utils"
import ProgressService from "@/services/progressService"
import type { Cosmetic, CosmeticSlot, Equipped } from "@/types/type.ts"

// Display order and labels; ids come from the API and match src/assets/mascot/<slot>/<id>.svg
const SLOTS: { slot: CosmeticSlot; label: string; optional: boolean }[] = [
    { slot: "robe", label: "Robe", optional: false },
    { slot: "weapon", label: "Weapon", optional: false },
    { slot: "head", label: "Headwear", optional: true },
    { slot: "aura", label: "Aura", optional: true },
    { slot: "frame", label: "Avatar frame", optional: true },
]
const REALM_NAMES = ["Body Tempering", "Qi Condensation", "Foundation Establishment", "Core Formation", "Nascent Soul"]
const STAGE_NAMES = ["Early", "Middle", "Late"]

const BADGE_INFO: Record<string, { icon: string; hint: string }> = {
    first_blood: { icon: "🗡️", hint: "Finish your first duel" },
    flawless_victory: { icon: "💮", hint: "Score 100% in a duel" },
    unbroken_meditation: { icon: "🔥", hint: "Reach a 7-day streak" },
    wanderer: { icon: "🗺️", hint: "Duel in 3 subjects" },
    library_keeper: { icon: "📜", hint: "Upload 5 manuals" },
    elder_slayer: { icon: "☯️", hint: "Beat a hard rival" },
    diligent_disciple: { icon: "🧘", hint: "100 meditation reviews" },
    breakthrough: { icon: "⚡", hint: "Reach Qi Condensation" },
}

const stageName = (index: number) => `${REALM_NAMES[Math.floor(index / 3)]} · ${STAGE_NAMES[index % 3]}`
const itemName = (id: string) => id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())

export default function Wardrobe() {
    const { progress, error, reload } = useProgress()
    const [saving, setSaving] = useState<string | null>(null)

    const equip = async (slot: CosmeticSlot, id: string | null) => {
        if (!progress || saving || progress.equipped[slot] === id) {
            return
        }
        try {
            setSaving(`${slot}:${id}`)
            const updated = await ProgressService.equip({ [slot]: id } as Partial<Equipped>)
            // Sidebar and other views pick up the new look without refetching
            window.dispatchEvent(new CustomEvent(PROGRESS_UPDATED_EVENT, { detail: updated }))
        } catch (err) {
            toast.error(getErrorMessage(err, "Couldn't equip that item."))
        } finally {
            setSaving(null)
        }
    }

    return (
        <main className="w-full space-y-6">
            <PageHeader icon={Shirt} title="Wardrobe" hint="Gear & loot" description="Dress your disciple with gear earned through breakthroughs." />

            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Wardrobe unavailable</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>We couldn't load your cultivation progress.</p>
                        <Button type="button" variant="outline" size="sm" onClick={reload}>Retry</Button>
                    </AlertDescription>
                </Alert>
            ) : null}

            {!progress && !error ? <Skeleton className="h-96 rounded-xl" /> : null}

            {progress ? (
                <div className="grid gap-6 lg:grid-cols-[320px_1fr] lg:items-start">
                    <Card className="lg:sticky lg:top-4">
                        <CardContent className="space-y-3 p-5 text-center">
                            <Disciple equipped={progress.equipped} className="mx-auto size-56" label="Your disciple, as currently equipped" />
                            <p className="font-display text-lg font-semibold tracking-wide">
                                {progress.realm.name} <span className="text-muted-foreground">· {progress.realm.stage}</span>
                            </p>
                            <CultivationBar realm={progress.realm} className="h-2" />
                            <p className="text-sm text-muted-foreground">{progress.xp} Qi</p>
                        </CardContent>
                    </Card>

                    <div className="space-y-6">
                        {SLOTS.map(({ slot, label, optional }) => {
                            const items = progress.cosmetics.filter((c) => c.slot === slot)
                            const choices: (Cosmetic | null)[] = optional ? [null, ...items] : items
                            return (
                                <section key={slot} aria-labelledby={`slot-${slot}`} className="space-y-3">
                                    <h2 id={`slot-${slot}`} className="text-base font-semibold">{label}</h2>
                                    <div role="radiogroup" aria-labelledby={`slot-${slot}`} className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                                        {choices.map((item) => {
                                            const id = item?.id ?? null
                                            const selected = progress.equipped[slot] === id
                                            const locked = item !== null && !item.unlocked
                                            return (
                                                <button
                                                    key={id ?? "none"}
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={selected}
                                                    disabled={locked || saving !== null}
                                                    onClick={() => void equip(slot, id)}
                                                    className={cn(
                                                        "flex flex-col items-center gap-1 rounded-xl border p-3 text-center text-sm transition-colors",
                                                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                                        selected ? "border-primary bg-primary/10 ring-1 ring-primary" : "hover:bg-muted/60",
                                                        locked && "cursor-not-allowed opacity-60",
                                                    )}
                                                >
                                                    <div className="relative">
                                                        <Disciple
                                                            equipped={{ ...progress.equipped, [slot]: id }}
                                                            showFrame={slot === "frame"}
                                                            className={cn("size-20", locked && "grayscale")}
                                                            label={`Preview: ${id ? itemName(id) : "none"}`}
                                                        />
                                                        {locked ? (
                                                            <Lock className="absolute right-0 top-0 size-4 text-muted-foreground" aria-hidden="true" />
                                                        ) : null}
                                                    </div>
                                                    <span className="font-medium">{id ? itemName(id) : "None"}</span>
                                                    {locked && item ? (
                                                        <span className="text-xs text-muted-foreground">Unlocks at {stageName(item.unlocked_at)}</span>
                                                    ) : null}
                                                </button>
                                            )
                                        })}
                                    </div>
                                </section>
                            )
                        })}

                        <Card>
                            <CardHeader>
                                <CardTitle>Loot</CardTitle>
                                <CardDescription>
                                    {progress.badges.filter((b) => b.earned).length} of {progress.badges.length} earned
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                    {progress.badges.map((badge) => (
                                        <li
                                            key={badge.key}
                                            className={cn("rounded-xl border p-3 text-center", !badge.earned && "opacity-50 grayscale")}
                                        >
                                            <span className="block text-3xl" aria-hidden="true">{BADGE_INFO[badge.key]?.icon ?? "🏅"}</span>
                                            <span className="block text-sm font-medium">{badge.name}</span>
                                            <span className="block text-xs text-muted-foreground">
                                                {badge.earned ? "Earned" : BADGE_INFO[badge.key]?.hint ?? "Locked"}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            ) : null}
        </main>
    )
}
