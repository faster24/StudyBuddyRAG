import { useEffect } from "react"
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react"

import { cn } from "@/lib/utils"

const W = 1600
const H = 900

// Deterministic jagged ridge, so every render (and the map later) draws the same mountains
function ridge(seed: number, baseY: number, amp: number, peaks: number): string {
    let s = seed
    const rand = () => {
        s = (s * 9301 + 49297) % 233280
        return s / 233280
    }
    const step = W / peaks
    let d = `M0 ${H} L0 ${baseY}`
    for (let i = 0; i < peaks; i++) {
        const x0 = i * step
        const peakX = x0 + step * (0.3 + rand() * 0.4)
        const peakY = baseY - amp * (0.45 + rand() * 0.55)
        const valleyY = baseY - amp * rand() * 0.25
        d += ` Q${(x0 + peakX) / 2} ${peakY + amp * 0.25} ${peakX} ${peakY}`
        d += ` Q${(peakX + x0 + step) / 2} ${peakY + amp * 0.3} ${x0 + step} ${valleyY}`
    }
    return `${d} L${W} ${H} Z`
}

const RIDGES = [
    { d: ridge(7, 560, 260, 5), fill: "var(--ridge-far)", depth: 6 },
    { d: ridge(23, 680, 200, 7), fill: "var(--ridge-mid)", depth: 14 },
    { d: ridge(51, 790, 150, 9), fill: "var(--ridge-near)", depth: 26 },
]

/** Night (or dawn) mountains behind auth pages and the Sect map. Parallax follows the pointer; static under reduced motion. */
export default function Landscape({ className }: { className?: string }) {
    const reduceMotion = useReducedMotion()
    const px = useMotionValue(0)
    const smooth = useSpring(px, { stiffness: 40, damping: 18 })
    const far = useTransform(smooth, (v) => v * RIDGES[0].depth)
    const mid = useTransform(smooth, (v) => v * RIDGES[1].depth)
    const near = useTransform(smooth, (v) => v * RIDGES[2].depth)
    const offsets = [far, mid, near]

    useEffect(() => {
        if (reduceMotion) {
            return
        }
        const onMove = (event: PointerEvent) => px.set(event.clientX / window.innerWidth - 0.5)
        window.addEventListener("pointermove", onMove)
        return () => window.removeEventListener("pointermove", onMove)
    }, [px, reduceMotion])

    return (
        <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="xMidYMax slice"
            className={cn("pointer-events-none absolute inset-0 size-full", className)}
            aria-hidden="true"
        >
            <defs>
                <linearGradient id="ls-sky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" style={{ stopColor: "var(--sky-top)" }} />
                    <stop offset="1" style={{ stopColor: "var(--sky-bottom)" }} />
                </linearGradient>
                <radialGradient id="ls-glow">
                    <stop offset="0" style={{ stopColor: "var(--moon)", stopOpacity: 0.45 }} />
                    <stop offset="1" style={{ stopColor: "var(--moon)", stopOpacity: 0 }} />
                </radialGradient>
            </defs>
            <rect width={W} height={H} fill="url(#ls-sky)" />
            <circle cx={1220} cy={190} r={170} fill="url(#ls-glow)" />
            <circle cx={1220} cy={190} r={62} style={{ fill: "var(--moon)" }} />
            {RIDGES.map((r, i) => (
                <motion.path key={r.d} d={r.d} style={{ fill: r.fill, x: reduceMotion ? 0 : offsets[i] }} />
            ))}
            <g className={reduceMotion ? undefined : "animate-[mist_38s_linear_infinite]"}>
                {[0, W].map((x) => (
                    <g key={x} transform={`translate(${x} 0)`}>
                        <ellipse cx={300} cy={720} rx={420} ry={34} style={{ fill: "var(--mist)" }} />
                        <ellipse cx={1050} cy={650} rx={380} ry={28} style={{ fill: "var(--mist)" }} />
                        <ellipse cx={700} cy={820} rx={520} ry={40} style={{ fill: "var(--mist)" }} />
                    </g>
                ))}
            </g>
        </svg>
    )
}

/** A paifang (sect gate): two lacquered pillars, an up-turned roof, a gold plaque and hanging lanterns. */
export function SectGate({ className }: { className?: string }) {
    const reduceMotion = useReducedMotion()
    const lantern = reduceMotion ? undefined : "animate-[flicker_3.2s_ease-in-out_infinite]"
    return (
        <svg viewBox="0 0 800 560" className={cn("pointer-events-none", className)} aria-hidden="true">
            {/* pillars */}
            <rect x={110} y={150} width={44} height={410} rx={4} style={{ fill: "var(--gate-wood)" }} />
            <rect x={646} y={150} width={44} height={410} rx={4} style={{ fill: "var(--gate-wood)" }} />
            <rect x={98} y={530} width={68} height={30} rx={3} style={{ fill: "var(--gate-stone)" }} />
            <rect x={634} y={530} width={68} height={30} rx={3} style={{ fill: "var(--gate-stone)" }} />
            {/* beams */}
            <rect x={80} y={150} width={640} height={26} rx={3} style={{ fill: "var(--gate-wood)" }} />
            <rect x={130} y={196} width={540} height={14} rx={3} style={{ fill: "var(--gate-wood)" }} />
            {/* roof with up-turned eaves */}
            <path
                d="M20 150 Q60 146 90 120 L170 70 Q400 40 630 70 L710 120 Q740 146 780 150 Q760 132 748 118 L690 64 Q400 22 110 64 L52 118 Q40 132 20 150 Z"
                style={{ fill: "var(--gate-roof)", stroke: "var(--gold)", strokeWidth: 2, strokeOpacity: 0.6 }}
            />
            <path d="M150 64 Q400 30 650 64 L600 40 Q400 14 200 40 Z" style={{ fill: "var(--gate-roof)" }} />
            <rect x={110} y={140} width={580} height={10} style={{ fill: "var(--gate-roof)" }} />
            {/* plaque */}
            <rect x={330} y={84} width={140} height={58} rx={5} style={{ fill: "var(--gate-wood)", stroke: "var(--gold)", strokeWidth: 3 }} />
            <text
                x={400}
                y={124}
                textAnchor="middle"
                fontSize={32}
                fontFamily="serif"
                fontWeight={700}
                style={{ fill: "var(--gold)" }}
            >
                山門
            </text>
            {/* lanterns */}
            {[188, 612].map((x) => (
                <g key={x}>
                    <line x1={x} y1={176} x2={x} y2={226} stroke="var(--gate-roof)" strokeWidth={2} />
                    <circle cx={x} cy={252} r={34} className={lantern} style={{ fill: "var(--lantern)", opacity: 0.18 }} />
                    <rect x={x - 18} y={226} width={36} height={50} rx={14} style={{ fill: "var(--lantern)" }} />
                    <rect x={x - 12} y={222} width={24} height={6} rx={2} style={{ fill: "var(--gate-roof)" }} />
                    <rect x={x - 12} y={274} width={24} height={6} rx={2} style={{ fill: "var(--gate-roof)" }} />
                </g>
            ))}
        </svg>
    )
}
