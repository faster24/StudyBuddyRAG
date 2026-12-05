import { cn } from "@/lib/utils"
import type { Equipped } from "@/types/type.ts"

// Every layer shares one 512x512 canvas (see scripts/gen_mascot.py), so stacking them lines up
const LAYERS = import.meta.glob<string>("../assets/mascot/**/*.svg", { eager: true, query: "?url", import: "default" })
const layer = (path: string): string | undefined => LAYERS[`../assets/mascot/${path}.svg`]

const AURA_COLORS: Record<string, string> = {
    jade: "#2dd4bf",
    azure: "#60a5fa",
    gold: "#facc15",
    violet: "#a78bfa",
    "white-gold": "#fde68a",
}

export type Expression = "idle" | "happy" | "hurt" | "victory" | "meditating"
export type RivalKey = "brat" | "elder" | "cult-master"

type DiscipleProps = {
    equipped?: Partial<Equipped>
    expression?: Expression
    showFrame?: boolean
    className?: string
    label?: string
    view?: "front" | "back"
    // Set on the Sect map only: draws the legs as their own layers so they can step (true = walking now)
    walking?: boolean
}

const Layer = ({ src, className }: { src?: string; className?: string }) =>
    src ? <img src={src} alt="" draggable={false} className={cn("absolute inset-0 size-full select-none", className)} /> : null

/** The learner's mascot: base body plus whatever robe, weapon, headwear, aura and frame are equipped. */
export default function Disciple({
    equipped = {},
    expression = "idle",
    showFrame = true,
    className,
    label = "Your disciple",
    view = "front",
    walking,
}: DiscipleProps) {
    const back = view === "back" ? "back/" : ""
    const split = walking !== undefined || view === "back"
    const aura = equipped.aura ? AURA_COLORS[equipped.aura] : undefined
    const auraUrl = layer("aura/aura")
    return (
        <div role="img" aria-label={label} className={cn("relative aspect-square shrink-0", className)}>
            {aura && auraUrl ? (
                // The aura is one white shape tinted per realm through a CSS mask
                <div
                    className="absolute inset-0"
                    style={{
                        backgroundColor: aura,
                        // Quoted: small SVGs are inlined as data: URIs, which break an unquoted url()
                        maskImage: `url(${JSON.stringify(auraUrl)})`,
                        WebkitMaskImage: `url(${JSON.stringify(auraUrl)})`,
                        maskSize: "contain",
                        WebkitMaskSize: "contain",
                    }}
                />
            ) : null}
            {split ? (
                <>
                    <Layer src={layer("base/leg-left")} className={cn(walking && "walk-leg-l")} />
                    <Layer src={layer("base/leg-right")} className={cn(walking && "walk-leg-r")} />
                </>
            ) : null}
            <div className={cn("absolute inset-0", walking && "walk-body")}>
                <Layer src={layer(split ? (back ? "back/body" : "base/torso") : "base/body")} />
                <Layer src={equipped.robe ? layer(`${back}robe/${equipped.robe}`) : undefined} />
                {back ? null : <Layer src={layer(`expr/${expression}`)} />}
                {back ? (
                    // From behind, the slung weapon sits under the hair and headwear
                    <>
                        <Layer src={equipped.weapon ? layer(`back/weapon/${equipped.weapon}`) : undefined} />
                        <Layer src={equipped.head ? layer(`back/head/${equipped.head}`) : undefined} />
                    </>
                ) : (
                    <>
                        <Layer src={equipped.head ? layer(`head/${equipped.head}`) : undefined} />
                        <Layer src={equipped.weapon ? layer(`weapon/${equipped.weapon}`) : undefined} />
                    </>
                )}
            </div>
            {showFrame && equipped.frame ? <Layer src={layer(`frame/${equipped.frame}`)} /> : null}
        </div>
    )
}

export function Rival({ rival, className, label }: { rival: RivalKey; className?: string; label: string }) {
    return (
        <div role="img" aria-label={label} className={cn("relative aspect-square shrink-0", className)}>
            {/* Mirrored so the rival faces the disciple */}
            <img src={layer(`rival/${rival}`)} alt="" draggable={false} className="absolute inset-0 size-full -scale-x-100 select-none" />
        </div>
    )
}
