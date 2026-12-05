// Self-check for src/lib/walk.ts. Run: node scripts/check_walk.ts
import assert from "node:assert/strict"

import { direction, step, viewFor } from "../src/lib/walk.ts"

const walls = [{ gx: 5, gy: 5, a: 1, b: 1 }]

// Screen-right is +gx / -gy; diagonals are normalised so they aren't faster
assert.deepEqual(direction(["d"]).map((v) => +v.toFixed(3)), [0.707, -0.707])
assert.deepEqual(direction(["ArrowUp", "ArrowDown"]), [0, 0])
const diag = direction(["w", "d"])
assert.ok(Math.abs(Math.hypot(...diag) - 1) < 1e-9)

// Clamped to the plateau edge
assert.equal(step({ gx: 9.5, gy: 2 }, [1, 0], 1, []).gx, 9.6)

// Stops at a wall instead of walking through it
const atWall = step({ gx: 3.5, gy: 5 }, [1, 0], 1, walls)
assert.ok(atWall.gx < 5 - 1, `entered wall at ${atWall.gx}`)

// Slides along the wall on the free axis
const slide = step({ gx: 3.7, gy: 5 }, [0.707, 0.707], 0.2, walls)
assert.equal(slide.gx, 3.7)
assert.ok(slide.gy > 5)

// Back view for up, up-left and up-right; front for everything else
for (const keys of [["w"], ["w", "a"], ["ArrowUp", "ArrowRight"]]) assert.equal(viewFor(direction(keys)), "back", keys.join("+"))
for (const keys of [["s"], ["a"], ["d"], ["s", "d"], []]) assert.equal(viewFor(direction(keys)), "front", keys.join("+"))

console.log("walk checks passed")
