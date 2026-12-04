"""Generate the isometric Sect map buildings as SVGs.

Usage: python3 scripts/gen_sect.py src/assets/sect

Every building shares one 320x320 canvas whose ground anchor (the footprint centre) sits at
(160, 230), so SectMap can place them by that point. Projection is 2:1 isometric:
screen x = x - y, screen y = (x + y) / 2 - z. 50 units = one map grid cell.
"""
import pathlib
import sys

OUT = pathlib.Path(sys.argv[1])
AX, AY = 160, 230
INK = "#1d1712"
GOLD = "#d4a017"
GLOW = "#fbbf24"
STONE = ("#c4bdac", "#958e7f", "#726c60")  # top, left, right
WALL = ("#a8331f", "#9b2c1f", "#77221a")
ROOF = ("#1c3a35", "#2f5c55", "#234840")  # back, left, right
WOOD = ("#7a4a2a", "#6b3b22", "#4f2a17")
ROCK = ("#5d6b64", "#6f7d75", "#525e58")


def P(x, y, z=0.0):
    return AX + x - y, AY + (x + y) / 2 - z


def poly(points, fill, cls="", stroke=True):
    pts = " ".join(f"{px:.1f},{py:.1f}" for px, py in (P(*p) for p in points))
    s = f' stroke="{INK}" stroke-width="2" stroke-linejoin="round"' if stroke else ""
    c = f' class="{cls}"' if cls else ""
    return f'<polygon points="{pts}" fill="{fill}"{s}{c}/>'


def box(a, b, z0, h, colors, cx=0, cy=0):
    top, left, right = colors
    z1 = z0 + h
    return (
        poly([(cx - a, cy + b, z0), (cx + a, cy + b, z0), (cx + a, cy + b, z1), (cx - a, cy + b, z1)], left)
        + poly([(cx + a, cy - b, z0), (cx + a, cy + b, z0), (cx + a, cy + b, z1), (cx + a, cy - b, z1)], right)
        + poly([(cx - a, cy - b, z1), (cx + a, cy - b, z1), (cx + a, cy + b, z1), (cx - a, cy + b, z1)], top)
    )


def tip(cx, cy, z, sx, sy, fill):
    # Up-turned eave corner, the signature curve of a Chinese roof
    return poly([(cx - sx * 12, cy, z), (cx, cy - sy * 12, z), (cx + sx * 6, cy + sy * 6, z + 12)], fill)


def roof(a, b, z, h, o=12, colors=ROOF):
    """Hip roof: overhanging eaves, ridge along the longer axis, gold ridge line, up-turned corners."""
    back, left, right = colors
    A, B = a + o, b + o
    r = max(A - B, 0)
    return (
        poly([(-A, -B, z), (A, -B, z), (r, 0, z + h), (-r, 0, z + h)], back)
        + poly([(-A, -B, z), (-A, B, z), (-r, 0, z + h)], back)
        + poly([(-A, B, z), (A, B, z), (r, 0, z + h), (-r, 0, z + h)], left)
        + poly([(A, -B, z), (A, B, z), (r, 0, z + h)], right)
        + (f'<line x1="{P(-r, 0, z + h)[0]:.1f}" y1="{P(-r, 0, z + h)[1]:.1f}" x2="{P(r, 0, z + h)[0]:.1f}" '
           f'y2="{P(r, 0, z + h)[1]:.1f}" stroke="{GOLD}" stroke-width="4" stroke-linecap="round"/>' if r else "")
        + tip(-A, B, z, -1, 1, left) + tip(A, B, z, 1, 1, left) + tip(A, -B, z, 1, -1, right)
    )


def skirt(A, T, z, h, colors=ROOF):
    """Pagoda eave: a square frustum from half-size A down at z to T up at z + h."""
    _, left, right = colors
    return (
        poly([(-A, A, z), (A, A, z), (T, T, z + h), (-T, T, z + h)], left)
        + poly([(A, -A, z), (A, A, z), (T, T, z + h), (T, -T, z + h)], right)
        + poly([(-T, -T, z + h), (T, -T, z + h), (T, T, z + h), (-T, T, z + h)], left)
        + tip(-A, A, z, -1, 1, left) + tip(A, A, z, 1, 1, left) + tip(A, -A, z, 1, -1, right)
    )


def window_left(x0, x1, z0, z1, b, fill=GLOW):
    """A lit window on the y=+b (left-facing) wall."""
    return poly([(x0, b, z0), (x1, b, z0), (x1, b, z1), (x0, b, z1)], fill, "glow")


def window_right(y0, y1, z0, z1, a, fill=GLOW):
    return poly([(a, y0, z0), (a, y1, z0), (a, y1, z1), (a, y0, z1)], fill, "glow")


def finial(z, height=26):
    x, y = P(0, 0, z)
    return (
        f'<line x1="{x}" y1="{y}" x2="{x}" y2="{y - height}" stroke="{INK}" stroke-width="3"/>'
        f'<circle cx="{x}" cy="{y - height * 0.45}" r="6" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>'
        f'<circle cx="{x}" cy="{y - height}" r="4" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>'
    )


def svg(body):
    style = (
        "<style>@media (prefers-reduced-motion: no-preference){"
        ".glow{animation:glow 3.4s ease-in-out infinite}"
        "@keyframes glow{0%,100%{opacity:1}50%{opacity:.72}}}</style>"
    )
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320">'
        f"{style}{body}</svg>\n"
    )


def hall():
    return (
        box(76, 72, 0, 12, STONE)
        + box(64, 44, 12, 40, WALL)
        # door with gold frame, windows either side
        + poly([(-13, 44, 12), (13, 44, 12), (13, 44, 40), (-13, 44, 40)], "#3b1a12")
        + poly([(-13, 44, 40), (13, 44, 40), (13, 44, 43), (-13, 44, 43)], GOLD)
        + window_left(-50, -30, 24, 40, 44) + window_left(30, 50, 24, 40, 44)
        + window_right(-14, 14, 24, 40, 64)
        + roof(64, 44, 52, 18, 14)
        + box(44, 26, 70, 18, WALL)
        + poly([(-18, 26, 74), (18, 26, 74), (18, 26, 86), (-18, 26, 86)], GOLD)
        + roof(44, 26, 88, 30, 12)
    )


def library():
    return (
        box(58, 58, 0, 10, STONE)
        + box(38, 38, 10, 30, WALL)
        + poly([(-10, 38, 10), (10, 38, 10), (10, 38, 34), (-10, 38, 34)], "#3b1a12")
        + window_right(-24, -10, 20, 32, 38) + window_right(10, 24, 20, 32, 38)
        + skirt(56, 30, 40, 14)
        + box(30, 30, 54, 40, WALL)
        + window_left(-20, -6, 70, 86, 30) + window_left(6, 20, 70, 86, 30) + window_right(-8, 8, 70, 86, 30)
        + skirt(46, 22, 94, 12)
        + box(22, 22, 106, 34, WALL)
        + window_left(-8, 8, 120, 134, 22) + window_right(-8, 8, 120, 134, 22)
        + skirt(38, 0, 140, 30)
        + finial(170)
    )


def arena():
    cx, cy = P(0, 0, 14)
    back, front = "", ""
    # Banner poles at the four corners; the two nearer the viewer are drawn over the ring
    for px, py in [(-62, -62), (62, -62), (-62, 62), (62, 62)]:
        flag = "#2dd4bf" if px == py else "#b91c1c"
        top = P(px, py, 74)
        part = box(3, 3, 14, 60, WOOD, px, py) + (
            f'<polygon points="{top[0]:.1f},{top[1]:.1f} {top[0] + 26:.1f},{top[1] + 8:.1f} {top[0]:.1f},{top[1] + 18:.1f}" '
            f'fill="{flag}" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>'
        )
        if px + py <= 0:
            back += part
        else:
            front += part
    return (
        box(72, 72, 0, 14, STONE)
        + back
        # duelling ring and a gold seal at its centre
        + f'<ellipse cx="{cx}" cy="{cy}" rx="{48 * 1.414:.1f}" ry="{48 / 1.414:.1f}" fill="#b8ae94" stroke="#b91c1c" stroke-width="5"/>'
        + f'<ellipse cx="{cx}" cy="{cy}" rx="{14 * 1.414:.1f}" ry="{14 / 1.414:.1f}" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>'
        + front
    )


def cave():
    A, B, H = 66, 58, 96
    # Point on the sloped left face: t=0 at the ground edge, t=1 at the ridge
    def face(x, t):
        return (x * (1 - t * 0.55), B * (1 - t), H * t)

    mouth = [face(-24, 0), face(-24, 0.26), face(-12, 0.4), face(0, 0.44), face(12, 0.4), face(24, 0.26), face(24, 0)]
    pond_c = P(10, 84, 0)
    return (
        roof(A - 4, B - 4, 0, H, 4, (ROCK[2], ROCK[1], ROCK[2]))
        + roof(30, 26, 30, 92, 0, (ROCK[2], ROCK[0], ROCK[2])).replace(GOLD, "#93a59b")
        + poly(mouth, "#14100c")
        + poly([face(-10, 0), face(-10, 0.18), face(0, 0.24), face(10, 0.18), face(10, 0)], GLOW, "glow", stroke=False)
        + f'<ellipse cx="{pond_c[0]}" cy="{pond_c[1]}" rx="52" ry="20" fill="#2a8f86" stroke="{INK}" stroke-width="2"/>'
        + "".join(
            f'<circle cx="{pond_c[0] + dx}" cy="{pond_c[1] + dy}" r="5" fill="#f9a8d4" stroke="{INK}" stroke-width="1.5"/>'
            for dx, dy in [(-22, -2), (8, 6), (26, -6)]
        )
    )


def tower():
    return (
        box(36, 36, 0, 10, STONE)
        + box(26, 26, 10, 58, WALL)
        + window_left(-8, 8, 22, 38, 26) + window_left(-8, 8, 46, 60, 26)
        + window_right(-8, 8, 22, 38, 26) + window_right(-8, 8, 46, 60, 26)
        + skirt(42, 20, 68, 12)
        + box(20, 20, 80, 40, WALL)
        + window_left(-7, 7, 90, 110, 20) + window_right(-7, 7, 90, 110, 20)
        + skirt(36, 0, 120, 34)
        + finial(154, 30)
    )


def wardrobe():
    pillars_back = box(4, 4, 10, 70, WOOD, -44, -32) + box(4, 4, 10, 70, WOOD, 44, -32) + box(4, 4, 10, 70, WOOD, -44, 32)
    pillar_front = box(4, 4, 10, 70, WOOD, 44, 32)
    # A jade robe on a stand: body, sleeves, sash
    robe = (
        box(12, 7, 10, 34, ("#2dd4bf", "#14b8a6", "#0f766e"))
        + box(24, 6, 34, 9, ("#2dd4bf", "#14b8a6", "#0f766e"))
        + poly([(-12, 7, 24), (12, 7, 24), (12, 7, 28), (-12, 7, 28)], GOLD)
    )
    return (
        box(58, 46, 0, 10, STONE)
        + pillars_back
        + robe
        + pillar_front
        + roof(48, 36, 80, 24, 8)
    )


def board():
    # Two posts, a notice board facing the viewer, pinned challenge scrolls, and a little roof
    papers = ""
    for x0, z0 in [(-28, 40), (-4, 44), (16, 36)]:
        papers += poly([(x0, 0.5, z0), (x0 + 14, 0.5, z0), (x0 + 14, 0.5, z0 + 18), (x0, 0.5, z0 + 18)], "#f4efe6")
        papers += poly([(x0, 0.5, z0 + 16), (x0 + 14, 0.5, z0 + 16), (x0 + 14, 0.5, z0 + 18), (x0, 0.5, z0 + 18)], "#b91c1c")
    return (
        box(40, 12, 0, 6, STONE)
        + box(3, 3, 6, 70, WOOD, -34, 0)
        + box(3, 3, 6, 70, WOOD, 34, 0)
        + poly([(-36, 0, 30), (36, 0, 30), (36, 0, 66), (-36, 0, 66)], WOOD[1])
        + papers
        + roof(40, 6, 76, 12, 6)
    )


BUILDINGS = {
    "hall": hall,
    "library": library,
    "arena": arena,
    "cave": cave,
    "tower": tower,
    "wardrobe": wardrobe,
    "board": board,
}

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, draw in BUILDINGS.items():
        (OUT / f"{name}.svg").write_text(svg(draw()))
    print(f"wrote {len(BUILDINGS)} buildings to {OUT}")
