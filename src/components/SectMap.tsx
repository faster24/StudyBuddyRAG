import { memo, type RefObject, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { useReducedMotion } from "motion/react"

import Disciple from "@/components/Disciple"
import Landscape from "@/components/Landscape"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import { direction, type Footprint, type GridPos, isWalkKey, step, viewFor } from "@/lib/walk"
import type { Equipped } from "@/types/type.ts"

import arena from "@/assets/sect/arena.svg"
import board from "@/assets/sect/board.svg"
import cave from "@/assets/sect/cave.svg"
import hall from "@/assets/sect/hall.svg"
import library from "@/assets/sect/library.svg"
import tower from "@/assets/sect/tower.svg"
import wardrobe from "@/assets/sect/wardrobe.svg"

// Map is a 1200x800 scene; grid (gx, gy) runs 0..10 on a 2:1 isometric diamond
const MAP_W = 1200
const MAP_H = 800
const iso = (gx: number, gy: number) => ({ x: 600 + (gx - gy) * 50, y: 230 + (gx + gy) * 25 })
// Building SVGs share a 320x320 canvas anchored at (160, 230), see scripts/gen_sect.py
const CANVAS = 320
const ANCHOR = { x: 160, y: 230 }
// Buildings draw a little under their native size so the compound has room to breathe
const SCALE = 0.85

export type SectStats = {
    notes: number | null
    quizzes: number | null
    bestScore: number | null
    cards: number | null
    missionsDone: number | null
    missionsTotal: number | null
    unlocked: number | null
}

type Place = {
    key: string
    name: string
    hint: string
    href: string
    src: string
    at: [number, number]
    // Clickable area inside the 320x320 canvas: x, y, w, h
    hit: [number, number, number, number]
    // Footprint half-extents in building units (from gen_sect.py), used to stop the disciple walking through walls
    size: [number, number]
    badge: (s: SectStats) => string | null
}

const count = (n: number | null, one: string, many: string) => (n === null ? null : `${n} ${n === 1 ? one : many}`)

// Listed back to front, so nearer buildings draw over farther ones
const PLACES: Place[] = [
    {
        key: "hall", name: "Sect Hall", hint: "Missions", href: "/dashboard", src: hall, at: [2.0, 2.0], hit: [40, 110, 240, 150], size: [76, 72],
        badge: (s) => (s.missionsDone === null ? null : `${s.missionsDone}/${s.missionsTotal} missions`),
    },
    {
        key: "library", name: "Library Pavilion", hint: "Your notes", href: "/knowledge-base", src: library, at: [1.9, 7.7], hit: [60, 30, 200, 250], size: [58, 58],
        badge: (s) => count(s.notes, "note", "notes"),
    },
    {
        key: "cave", name: "Meditation Cave", hint: "Flashcards", href: "/flashcards", src: cave, at: [7.4, 1.6], hit: [30, 110, 260, 180], size: [62, 54],
        badge: (s) => count(s.cards, "card", "cards"),
    },
    {
        key: "board", name: "Challenge Board", hint: "Generate quiz", href: "/generate-questions", src: board, at: [4.6, 6.2], hit: [90, 130, 145, 135], size: [40, 12],
        badge: () => "Post a challenge",
    },
    {
        key: "tower", name: "Elder's Counsel", hint: "Study with AI", href: "/chat", src: tower, at: [9.8, 6.0], hit: [80, 40, 160, 225], size: [36, 36],
        badge: () => "Ask the Elder",
    },
    {
        key: "wardrobe", name: "Wardrobe", hint: "Gear & loot", href: "/wardrobe", src: wardrobe, at: [5.2, 9.6], hit: [50, 90, 220, 190], size: [58, 46],
        badge: (s) => count(s.unlocked, "item", "items"),
    },
    {
        key: "arena", name: "Duel Arena", hint: "My quizzes", href: "/my-quizzes", src: arena, at: [8.2, 8.2], hit: [40, 100, 240, 200], size: [72, 72],
        badge: (s) =>
            s.quizzes === null ? null : `${count(s.quizzes, "rival", "rivals")}${s.bestScore === null ? "" : ` · best ${s.bestScore}%`}`,
    },
]

const StaticLandscape = memo(Landscape)

const pct = (value: number, of: number) => `${(value / of) * 100}%`
const TREES: [number, number][] = [[0.6, 4.6], [0.4, 9.4], [9.4, 0.5], [9.6, 8.6], [6.2, 0.4], [0.3, 0.8], [9.5, 6.4], [2.8, 9.7]]
// Decoration only: the disciple walks past these
const LANTERNS: [number, number][] = [[3.0, 3.6], [3.6, 3.0], [6.2, 6.7], [6.7, 6.2], [2.9, 6.2], [6.6, 2.6]]
const ROCKS: [number, number, number][] = [[4.2, 1.0, 1], [8.8, 2.9, 0.8], [0.9, 6.0, 1.1], [5.6, 8.4, 0.7], [1.2, 3.2, 0.6]]
const TUFTS: [number, number][] = [
    [1.4, 1.2], [3.2, 0.7], [5.2, 1.6], [8.6, 1.1], [9.2, 3.6], [8.4, 4.9], [7.6, 9.3], [6.4, 9.2],
    [3.8, 8.6], [1.2, 8.4], [0.8, 5.4], [2.4, 4.2], [4.4, 2.6], [8.9, 7.2], [3.6, 9.4], [6.8, 4.4],
]
const POND = iso(1.8, 4.6)
const PATH_HUB = iso(5, 5)
const START: GridPos = { gx: 5.8, gy: 5.0 }
const WALLS: Footprint[] = PLACES.map((p) => ({ gx: p.at[0], gy: p.at[1], a: (p.size[0] * SCALE) / 50, b: (p.size[1] * SCALE) / 50 }))

const isTyping = (target: EventTarget | null) =>
    target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))

const STEP_SECONDS = 0.18 // one footfall; matches the walk-step / walk-dip keyframes in index.css
const MAX_PUFFS = 8
type Puff = { id: number; x: number; y: number; size: number; dx: number; dy: number }

/** WASD / arrow-key walking. Keys only count while the map is at least half on screen and nobody is typing. */
function useWalker(mapRef: RefObject<HTMLElement | null>, dust: boolean) {
    const [pos, setPos] = useState<GridPos>(START)
    const [facing, setFacing] = useState<1 | -1>(1)
    const [view, setView] = useState<"front" | "back">("front")
    const [moving, setMoving] = useState(false)
    const [moved, setMoved] = useState(false)
    const [puffs, setPuffs] = useState<Puff[]>([])
    const dustRef = useRef(dust)

    useEffect(() => {
        dustRef.current = dust
    }, [dust])

    useEffect(() => {
        const keys = new Set<string>()
        let frame = 0
        let last = 0
        let current = START
        let stepClock = 0
        let foot = 1
        let puffId = 0
        let turnBack = 0
        let visible = false // stays off when no map is mounted (phone list view)
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.intersectionRatio >= 0.5
        }, { threshold: [0, 0.5, 1] })
        if (mapRef.current) {
            observer.observe(mapRef.current)
        }

        const tick = (now: number) => {
            const dir = direction(keys)
            if (dir[0] === 0 && dir[1] === 0) {
                frame = 0
                setMoving(false)
                // Hold the last facing a moment, then turn to face the viewer
                turnBack = window.setTimeout(() => setView("front"), 600)
                return
            }
            const seconds = Math.min((now - last) / 1000, 0.25)
            last = now
            current = step(current, dir, seconds, WALLS)
            setPos(current)
            setView(viewFor(dir))
            // Screen x grows with gx - gy, so that decides which way the sprite faces
            const screenX = dir[0] - dir[1]
            if (Math.abs(screenX) > 1e-9) {
                setFacing(screenX > 0 ? 1 : -1)
            }
            stepClock += seconds
            if (stepClock >= STEP_SECONDS) {
                stepClock -= STEP_SECONDS
                foot = -foot
                if (dustRef.current) {
                    // Kicked up just behind the heel that landed, drifting on against the direction of travel
                    const heel = iso(current.gx, current.gy)
                    const sx = screenX * 50
                    const sy = (dir[0] + dir[1]) * 25
                    const len = Math.hypot(sx, sy) || 1
                    const [bx, by] = [-sx / len, -sy / len] // unit vector pointing backwards on screen
                    const kick = (back: number, side: number, size: number): Puff => ({
                        id: ++puffId,
                        x: heel.x + foot * 7 + bx * back - by * side,
                        y: heel.y - 9 + by * back * 0.6 + bx * side * 0.5,
                        size,
                        dx: bx * 12,
                        dy: by * 6,
                    })
                    setPuffs((list) => [...list, kick(10, 0, 12), kick(15, foot * 5, 8)].slice(-MAX_PUFFS))
                }
            }
            frame = requestAnimationFrame(tick)
        }

        const onDown = (event: KeyboardEvent) => {
            if (!visible || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target) || !isWalkKey(event.key)) {
                return
            }
            if (event.key.startsWith("Arrow")) {
                event.preventDefault() // walk instead of scrolling the page
            }
            keys.add(event.key.toLowerCase())
            if (!frame) {
                window.clearTimeout(turnBack)
                stepClock = STEP_SECONDS / 2 // first puff lands half a step in, like the first footfall
                last = performance.now()
                setMoving(true)
                setMoved(true)
                frame = requestAnimationFrame(tick)
            }
        }
        const onUp = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase())
        const onBlur = () => keys.clear() // never keep walking after the window loses focus

        window.addEventListener("keydown", onDown)
        window.addEventListener("keyup", onUp)
        window.addEventListener("blur", onBlur)
        return () => {
            window.removeEventListener("keydown", onDown)
            window.removeEventListener("keyup", onUp)
            window.removeEventListener("blur", onBlur)
            observer.disconnect()
            cancelAnimationFrame(frame)
            window.clearTimeout(turnBack)
        }
    }, [mapRef])

    const clearPuff = (id: number) => setPuffs((list) => list.filter((p) => p.id !== id))
    return { pos, facing, view, moving, moved, puffs, clearPuff }
}

const Ground = memo(function Ground() {
    const top = iso(0, 0)
    const right = iso(10, 0)
    const bottom = iso(10, 10)
    const left = iso(0, 10)
    const court = [iso(3.6, 3.6), iso(6.4, 3.6), iso(6.4, 6.4), iso(3.6, 6.4)]
    const pts = (ps: { x: number; y: number }[]) => ps.map((p) => `${p.x},${p.y}`).join(" ")
    return (
        <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="absolute inset-0 size-full" aria-hidden="true">
            {/* plateau cliffs and grass */}
            <polygon points={pts([left, bottom, { x: bottom.x, y: bottom.y + 44 }, { x: left.x, y: left.y + 44 }])} style={{ fill: "var(--cliff-left)" }} />
            <polygon points={pts([bottom, right, { x: right.x, y: right.y + 44 }, { x: bottom.x, y: bottom.y + 44 }])} style={{ fill: "var(--cliff-right)" }} />
            <polygon points={pts([top, right, bottom, left])} style={{ fill: "var(--grass)" }} />
            {/* grass tufts */}
            {TUFTS.map(([gx, gy]) => {
                const { x, y } = iso(gx, gy)
                return <path key={`t${gx}-${gy}`} d={`M${x - 6},${y} l3,-9 M${x},${y} l0,-11 M${x + 6},${y} l-3,-9`} strokeWidth={2} strokeLinecap="round" style={{ stroke: "var(--grass-dark)" }} />
            })}
            {/* stone paths from the courtyard to every place, edged in darker stone */}
            {[26, 20].map((width) => PLACES.map((p) => {
                const end = iso(...p.at)
                return (
                    <line key={`${p.key}-${width}`} x1={PATH_HUB.x} y1={PATH_HUB.y} x2={end.x} y2={end.y}
                          strokeWidth={width} strokeLinecap="round" style={{ stroke: width === 26 ? "var(--path-edge)" : "var(--path)" }} />
                )
            }))}
            <polygon points={pts(court)} style={{ fill: "var(--path)", stroke: "var(--path-edge)", strokeWidth: 4 }} />
            {/* koi pond */}
            <ellipse cx={POND.x} cy={POND.y} rx={58} ry={29} fill="#2a8f86" stroke="#1d1712" strokeWidth={2} />
            <ellipse cx={POND.x - 4} cy={POND.y - 3} rx={44} ry={20} fill="#36a89d" />
            <ellipse cx={POND.x - 16} cy={POND.y + 2} rx={7} ry={3} fill="#f97316" transform={`rotate(-18 ${POND.x - 16} ${POND.y + 2})`} />
            <ellipse cx={POND.x + 14} cy={POND.y - 6} rx={6} ry={2.5} fill="#f4efe6" transform={`rotate(24 ${POND.x + 14} ${POND.y - 6})`} />
            {[[-30, -8], [24, 10], [34, -4]].map(([dx, dy]) => (
                <ellipse key={`${dx}`} cx={POND.x + dx} cy={POND.y + dy} rx={8} ry={4} fill="#4d9a52" stroke="#1d1712" strokeWidth={1} />
            ))}
            {/* rocks */}
            {ROCKS.map(([gx, gy, k]) => {
                const { x, y } = iso(gx, gy)
                return (
                    <g key={`r${gx}-${gy}`} stroke="#1d1712" strokeWidth={1.5} strokeLinejoin="round">
                        <polygon points={`${x - 14 * k},${y} ${x - 8 * k},${y - 12 * k} ${x + 4 * k},${y - 14 * k} ${x + 14 * k},${y - 2 * k} ${x + 6 * k},${y + 4 * k}`} style={{ fill: "var(--gate-stone)" }} />
                        <polygon points={`${x + 4 * k},${y - 14 * k} ${x + 14 * k},${y - 2 * k} ${x + 6 * k},${y + 4 * k} ${x + 2 * k},${y - 6 * k}`} fill="#000" fillOpacity={0.2} stroke="none" />
                    </g>
                )
            })}
            {/* stone lanterns; their light only shows at night */}
            {LANTERNS.map(([gx, gy]) => {
                const { x, y } = iso(gx, gy)
                return (
                    <g key={`l${gx}-${gy}`}>
                        <ellipse cx={x} cy={y - 4} rx={26} ry={13} style={{ fill: "var(--lantern)", opacity: "var(--lamp-glow)" }} />
                        <g stroke="#1d1712" strokeWidth={1.5} strokeLinejoin="round" style={{ fill: "var(--gate-stone)" }}>
                            <rect x={x - 7} y={y - 5} width={14} height={5} />
                            <rect x={x - 2.5} y={y - 17} width={5} height={12} />
                            <rect x={x - 6} y={y - 28} width={12} height={11} style={{ fill: "var(--lantern)" }} />
                            <polygon points={`${x - 10},${y - 28} ${x},${y - 36} ${x + 10},${y - 28}`} />
                        </g>
                    </g>
                )
            })}
            {/* pine trees around the edge */}
            {TREES.map(([gx, gy]) => {
                const { x, y } = iso(gx, gy)
                return (
                    <g key={`${gx}-${gy}`}>
                        <polygon points={`${x - 16},${y} ${x},${y - 46} ${x + 16},${y}`} style={{ fill: "var(--grass-dark)" }} stroke="#1d1712" strokeWidth={2} strokeLinejoin="round" />
                        <polygon points={`${x - 12},${y - 22} ${x},${y - 62} ${x + 12},${y - 22}`} style={{ fill: "var(--grass-dark)" }} stroke="#1d1712" strokeWidth={2} strokeLinejoin="round" />
                    </g>
                )
            })}
        </svg>
    )
})

function PlaceList({ stats }: { stats: SectStats }) {
    return (
        <ul className="grid gap-3 sm:grid-cols-2">
            {PLACES.map((p) => (
                <li key={p.key}>
                    <Link
                        to={p.href}
                        className="lacquer flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <img src={p.src} alt="" className="size-16 shrink-0" />
                        <div className="min-w-0">
                            <p className="font-display font-semibold tracking-wide">{p.name}</p>
                            <p className="text-xs text-muted-foreground">{p.hint}</p>
                            {p.badge(stats) ? <p className="text-xs text-gold">{p.badge(stats)}</p> : null}
                        </div>
                    </Link>
                </li>
            ))}
        </ul>
    )
}

/** The home screen: an isometric sect compound where each building opens a part of the app. */
export default function SectMap({ stats, equipped }: { stats: SectStats; equipped?: Partial<Equipped> }) {
    const isMobile = useIsMobile()
    const reduceMotion = useReducedMotion()
    const [active, setActive] = useState<string | null>(null)
    const mapRef = useRef<HTMLElement>(null)
    const walker = useWalker(mapRef, !reduceMotion)

    if (isMobile) {
        return <PlaceList stats={stats} />
    }

    // Buildings behind the disciple draw before it, nearer ones after; re-sorted as it walks
    const here = iso(walker.pos.gx, walker.pos.gy)
    const behind = PLACES.filter((p) => iso(...p.at).y < here.y)
    const front = PLACES.filter((p) => iso(...p.at).y >= here.y)

    const renderBuilding = (p: Place) => {
        const at = iso(...p.at)
        const [hx, hy, hw, hh] = p.hit
        const lit = active === p.key
        return (
            <div
                key={p.key}
                className="pointer-events-none absolute"
                style={{
                    left: pct(at.x - ANCHOR.x * SCALE, MAP_W),
                    top: pct(at.y - ANCHOR.y * SCALE, MAP_H),
                    width: pct(CANVAS * SCALE, MAP_W),
                    height: pct(CANVAS * SCALE, MAP_H),
                }}
            >
                <img
                    src={p.src}
                    alt=""
                    draggable={false}
                    className={cn(
                        "absolute inset-0 size-full select-none transition duration-300",
                        lit && "-translate-y-1.5 drop-shadow-[0_0_14px_var(--primary)]",
                    )}
                />
                <Link
                    to={p.href}
                    aria-label={[p.name, p.hint, p.badge(stats)].filter(Boolean).join(", ")}
                    onMouseEnter={() => setActive(p.key)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(p.key)}
                    onBlur={() => setActive(null)}
                    className="pointer-events-auto absolute rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    style={{ left: pct(hx, CANVAS), top: pct(hy, CANVAS), width: pct(hw, CANVAS), height: pct(hh, CANVAS) }}
                />
            </div>
        )
    }

    // Dust farther up-screen than the feet sits behind the sprite, nearer dust in front of it
    const renderDust = (farther: boolean) => (
        <>
            {walker.puffs.map((p) => (p.y < here.y - 12) === farther && (
                <span
                    key={p.id}
                    data-dust=""
                    onAnimationEnd={() => walker.clearPuff(p.id)}
                    className="dust pointer-events-none absolute rounded-full opacity-0"
                    style={{
                        left: pct(p.x, MAP_W),
                        top: pct(p.y, MAP_H),
                        width: pct(p.size, MAP_W),
                        aspectRatio: "1",
                        background: "radial-gradient(circle, var(--dust) 35%, transparent 72%)",
                        ["--dx" as string]: `${p.dx}px`,
                        ["--dy" as string]: `${p.dy}px`,
                    }}
                />
            ))}
        </>
    )

    return (
        <nav ref={mapRef} aria-label="Sect map" className="relative aspect-[3/2] w-full overflow-hidden rounded-xl border border-gold/30 bg-background">
            <StaticLandscape />
            <Ground />

            {behind.map(renderBuilding)}
            {renderDust(true)}
            <div
                className="pointer-events-none absolute"
                style={{ left: pct(here.x - 40, MAP_W), top: pct(here.y - 84, MAP_H), width: pct(80, MAP_W) }}
            >
                <div
                    className={cn(
                        "transition-transform duration-150",
                        walker.facing < 0 && "-scale-x-100",
                        walker.moving && "rotate-[4deg]", // lean into the stride; mirrored with the sprite
                    )}
                >
                    <Disciple equipped={equipped} showFrame={false} className="w-full" label="Your disciple" view={walker.view} walking={walker.moving} />
                </div>
            </div>
            {renderDust(false)}
            {front.map(renderBuilding)}

            {walker.moved ? null : (
                <p className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-gold/40 bg-card/85 px-2.5 py-1 text-xs text-muted-foreground backdrop-blur">
                    Move your disciple with <kbd className="font-semibold text-foreground">WASD</kbd> or the arrow keys
                </p>
            )}

            {/* Name plates sit above every building, so no roof hides a label */}
            {PLACES.map((p) => {
                const at = iso(...p.at)
                const [, hy, , hh] = p.hit
                const badge = p.badge(stats)
                return (
                    <Link
                        key={p.key}
                        to={p.href}
                        tabIndex={-1}
                        aria-hidden="true"
                        onMouseEnter={() => setActive(p.key)}
                        onMouseLeave={() => setActive(null)}
                        className={cn(
                            "absolute flex -translate-x-1/2 -translate-y-full flex-col items-center whitespace-nowrap rounded-md border bg-card/90 px-2 py-0.5 text-center shadow-lg backdrop-blur transition-colors",
                            active === p.key ? "border-primary" : "border-gold/50",
                        )}
                        style={{ left: pct(at.x, MAP_W), top: pct(at.y + (hy + hh - ANCHOR.y) * SCALE, MAP_H) }}
                    >
                        <span className="font-display text-xs font-semibold tracking-wide">{p.name}</span>
                        {badge ? <span className="text-[10px] text-gold">{badge}</span> : null}
                    </Link>
                )
            })}
        </nav>
    )
}
