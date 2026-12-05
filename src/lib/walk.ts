// Disciple movement on the Sect map, in grid units (the 10x10 isometric plateau)

export type GridPos = { gx: number; gy: number }
export type Footprint = { gx: number; gy: number; a: number; b: number } // centre and half-extents

export const WALK_SPEED = 3 // grid cells per second
const BODY = 0.25 // disciple's own half-width
const MIN = 0.4
const MAX = 9.6

// Screen-relative directions: up/down/left/right on screen, expressed as grid steps
const KEY_DIRS: Record<string, [number, number]> = {
    w: [-1, -1], arrowup: [-1, -1],
    s: [1, 1], arrowdown: [1, 1],
    a: [-1, 1], arrowleft: [-1, 1],
    d: [1, -1], arrowright: [1, -1],
}

export const isWalkKey = (key: string) => key.toLowerCase() in KEY_DIRS

/** Combined, normalised direction for the held keys; [0, 0] when nothing (or opposite keys) is held. */
export function direction(keys: Iterable<string>): [number, number] {
    let dx = 0
    let dy = 0
    for (const key of keys) {
        const dir = KEY_DIRS[key.toLowerCase()]
        if (dir) {
            dx += dir[0]
            dy += dir[1]
        }
    }
    const len = Math.hypot(dx, dy)
    return len === 0 ? [0, 0] : [dx / len, dy / len]
}

const blocked = (p: GridPos, walls: Footprint[]) =>
    walls.some((w) => Math.abs(p.gx - w.gx) < w.a + BODY && Math.abs(p.gy - w.gy) < w.b + BODY)

const clamp = (v: number) => Math.min(MAX, Math.max(MIN, v))

/** One movement step. Each axis is tried on its own, so the disciple slides along a wall instead of sticking to it. */
export function step(pos: GridPos, dir: [number, number], seconds: number, walls: Footprint[]): GridPos {
    // Small sub-steps, so a long frame (e.g. after a tab switch) can't tunnel through a wall
    const total = WALK_SPEED * seconds
    const parts = Math.max(1, Math.ceil(total / 0.1))
    const dist = total / parts
    let next = pos
    for (let i = 0; i < parts; i++) {
        const tryX = { gx: clamp(next.gx + dir[0] * dist), gy: next.gy }
        if (!blocked(tryX, walls)) next = tryX
        const tryY = { gx: next.gx, gy: clamp(next.gy + dir[1] * dist) }
        if (!blocked(tryY, walls)) next = tryY
    }
    return next
}

/** Back view whenever the walk has an upward screen component (screen y shrinks as gx + gy shrinks). */
export const viewFor = (dir: [number, number]): "front" | "back" => (dir[0] + dir[1] < -1e-9 ? "back" : "front")
