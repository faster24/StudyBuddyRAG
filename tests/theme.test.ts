import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8")

const palette = (selector: string): Record<string, string> => {
    const start = css.indexOf(`\n${selector} {\n`)
    const body = css.slice(start, css.indexOf("\n}\n", start))
    return Object.fromEntries([...body.matchAll(/--([\w-]+): (oklch\([^)]+\));/g)].map((m) => [m[1], m[2]]))
}

// OKLCH to relative luminance, clipped to what a normal screen can show
const luminance = (color: string): number => {
    const [l, c, h] = color.slice(6, -1).split(" ").map(Number)
    const a = c * Math.cos((h * Math.PI) / 180)
    const b = c * Math.sin((h * Math.PI) / 180)
    const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
    const clip = (n: number) => Math.min(1, Math.max(0, n))
    return 0.2126 * clip(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S)
        + 0.7152 * clip(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S)
        + 0.0722 * clip(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S)
}

const contrast = (one: string, two: string): number => {
    const [dark, light] = [luminance(one), luminance(two)].sort((a, b) => a - b)
    return (light + 0.05) / (dark + 0.05)
}

const TINTS = ["yellow", "coral", "mint", "sky", "grape"].map((t) => `tint-${t}`)
const FILLS = ["primary", "secondary", "accent", "destructive", "highlight", "success", "warning", "info", "sidebar-primary", "sidebar-accent"]

const TEXT: [string, string][] = [
    ...["background", "card", "popover", "muted", "sidebar", ...TINTS].map((bg): [string, string] => ["foreground", bg]),
    ...["background", "card", "muted", "sidebar", "accent", ...TINTS].map((bg): [string, string] => ["muted-foreground", bg]),
    ...FILLS.map((fill): [string, string] => [`${fill}-foreground`, fill]),
    ...["primary", "destructive", "success", "warning", "info"].flatMap((c): [string, string][] => [[c, "card"], [c, "background"]]),
]
const SHAPES: [string, string][] = [
    ...TINTS.flatMap((t): [string, string][] => [[`${t}-ink`, t], [`${t}-ink`, "sidebar"], [`${t}-ink`, "sidebar-accent"]]),
    ["input", "background"], ["input", "card"], ["ring", "background"], ["ring", "card"], ["sidebar-ring", "sidebar"],
]

for (const selector of [":root", ".dark"]) {
    test(`${selector} colours are readable`, () => {
        const colors = palette(selector)
        const failures = [...TEXT.map((pair) => [...pair, 4.5] as const), ...SHAPES.map((pair) => [...pair, 3] as const)]
            .map(([front, back, needed]) => ({ front, back, needed, ratio: contrast(colors[front], colors[back]) }))
            // Written this way round so a missing colour (NaN) fails too
            .filter(({ ratio, needed }) => !(ratio >= needed))
            .map(({ front, back, ratio, needed }) => `${front} on ${back}: ${ratio.toFixed(2)}, needs ${needed}`)
        assert.deepEqual(failures, [])
    })
}
