"""Generate the layered StudyBuddy disciple SVGs. All layers share one 512x512 canvas."""
import pathlib
import sys

OUT = pathlib.Path(sys.argv[1])
INK = "#3B2A23"
SKIN = "#F7D7C4"
HAIR = "#2B2118"
SHIRT = "#F4EFE6"


def svg(body: str, extra_defs: str = "") -> str:
    defs = f"<defs>{extra_defs}</defs>" if extra_defs else ""
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">'
        f"{defs}"
        f'<g stroke="{INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">{body}</g>'
        "</svg>\n"
    )


# Legs are kept as separate pieces so the map can animate a walk; body() still draws them in the original order
FOOT_L = f'<ellipse cx="216" cy="462" rx="30" ry="16" fill="{INK}"/>'
FOOT_R = f'<ellipse cx="296" cy="462" rx="30" ry="16" fill="{INK}"/>'
TROUSER_L = '<rect x="196" y="410" width="44" height="50" rx="12" fill="#E8E2D6"/>'
TROUSER_R = '<rect x="272" y="410" width="44" height="50" rx="12" fill="#E8E2D6"/>'


def body(hair=HAIR, skin=SKIN, ribbon="#B91C1C", topknot=True, hair_extra="", legs=True):
    knot = f'<circle cx="256" cy="74" r="34" fill="{hair}"/>' if topknot else ""
    # Drawn after the bangs so the ribbon isn't hidden
    tie = f'<path d="M228 104 L284 104" stroke="{ribbon}" stroke-width="12"/>' if topknot else ""
    return (
        # feet and trousers
        (FOOT_L + FOOT_R + TROUSER_L + TROUSER_R if legs else "") +
        # undershirt torso
        f'<path d="M186 300 Q256 282 326 300 L340 430 Q256 446 172 430 Z" fill="{SHIRT}"/>'
        # hands
        f'<circle cx="146" cy="404" r="22" fill="{skin}"/>'
        f'<circle cx="366" cy="404" r="22" fill="{skin}"/>'
        # neck
        f'<rect x="236" y="274" width="40" height="32" rx="10" fill="{skin}"/>'
        # hair back, topknot, ears, face, bangs
        f'<ellipse cx="256" cy="200" rx="126" ry="116" fill="{hair}"/>'
        f"{knot}"
        f'<ellipse cx="140" cy="212" rx="18" ry="24" fill="{skin}"/>'
        f'<ellipse cx="372" cy="212" rx="18" ry="24" fill="{skin}"/>'
        f'<path d="M146 190 Q150 302 256 302 Q362 302 366 190 Q330 150 256 148 Q182 150 146 190 Z" fill="{skin}"/>'
        f'<path d="M140 198 Q150 104 256 96 Q362 104 372 198 Q330 150 300 170 Q290 140 256 152 Q222 140 212 170 Q182 150 140 198 Z" fill="{hair}"/>'
        f"{tie}{hair_extra}"
    )


def robe(main, trim, sash):
    return (
        # sleeves (end just over the top of each hand, so hands peek out)
        f'<path d="M190 306 Q140 330 118 392 L172 400 Q186 362 204 340 Z" fill="{main}"/>'
        f'<path d="M322 306 Q372 330 394 392 L340 400 Q326 362 308 340 Z" fill="{main}"/>'
        # torso
        f'<path d="M178 296 Q256 278 334 296 L352 440 Q256 456 160 440 Z" fill="{main}"/>'
        # crossed collar showing the undershirt
        f'<path d="M214 292 L256 352 L298 292 Z" fill="{SHIRT}"/>'
        f'<path d="M212 292 L282 380" stroke="{trim}" stroke-width="16"/>'
        f'<path d="M300 292 L262 344" stroke="{trim}" stroke-width="16"/>'
        # sash with knot tails
        f'<rect x="168" y="372" width="176" height="26" rx="8" fill="{sash}"/>'
        f'<path d="M300 396 L292 430 M312 396 L320 428" stroke="{sash}" stroke-width="10"/>'
    )


def back_body(skin=SKIN, hair=HAIR, ribbon="#B91C1C"):
    """The disciple seen from behind: no face, hair covers the head, ribbon bow on the topknot."""
    return (
        f'<path d="M186 300 Q256 282 326 300 L340 430 Q256 446 172 430 Z" fill="{SHIRT}"/>'
        f'<circle cx="146" cy="404" r="22" fill="{skin}"/>'
        f'<circle cx="366" cy="404" r="22" fill="{skin}"/>'
        f'<rect x="236" y="274" width="40" height="32" rx="10" fill="{skin}"/>'
        f'<ellipse cx="140" cy="212" rx="18" ry="24" fill="{skin}"/>'
        f'<ellipse cx="372" cy="212" rx="18" ry="24" fill="{skin}"/>'
        f'<ellipse cx="256" cy="200" rx="126" ry="116" fill="{hair}"/>'
        # nape: hair parts into a short tail at the back of the neck
        f'<path d="M206 290 Q256 318 306 290 Q290 306 256 310 Q222 306 206 290 Z" fill="{hair}"/>'
        f'<path d="M200 130 Q256 112 312 130 M190 170 Q256 150 322 170" fill="none" stroke="#4a3a2e" stroke-width="4"/>'
        f'<circle cx="256" cy="74" r="34" fill="{hair}"/>'
        f'<path d="M256 100 L224 86 L226 116 Z M256 100 L288 86 L286 116 Z" fill="{ribbon}"/>'
        f'<path d="M250 104 L238 140 M262 104 L274 140" stroke="{ribbon}" stroke-width="8"/>'
    )


def back_robe(main, trim, sash):
    return (
        f'<path d="M190 306 Q140 330 118 392 L172 400 Q186 362 204 340 Z" fill="{main}"/>'
        f'<path d="M322 306 Q372 330 394 392 L340 400 Q326 362 308 340 Z" fill="{main}"/>'
        f'<path d="M178 296 Q256 278 334 296 L352 440 Q256 456 160 440 Z" fill="{main}"/>'
        # collar band and a centre back seam
        f'<path d="M200 298 Q256 284 312 298" fill="none" stroke="{trim}" stroke-width="16"/>'
        f'<path d="M256 300 L256 372" fill="none" stroke-width="3"/>'
        # sash tied in a bow at the back
        f'<rect x="168" y="372" width="176" height="26" rx="8" fill="{sash}"/>'
        f'<path d="M256 385 Q222 360 218 388 Q222 412 256 385 Z M256 385 Q290 360 294 388 Q290 412 256 385 Z" fill="{sash}"/>'
        f'<circle cx="256" cy="385" r="9" fill="{sash}"/>'
        f'<path d="M250 392 L238 436 M262 392 L274 434" stroke="{sash}" stroke-width="10"/>'
    )


BROWS = '<path d="M188 186 Q208 176 228 186 M284 186 Q304 176 324 186" fill="none"/>'
BLUSH = (
    '<ellipse cx="182" cy="252" rx="18" ry="10" fill="#F4A6A0" stroke="none" opacity=".7"/>'
    '<ellipse cx="330" cy="252" rx="18" ry="10" fill="#F4A6A0" stroke="none" opacity=".7"/>'
)
OPEN_EYES = (
    f'<ellipse cx="208" cy="220" rx="13" ry="18" fill="{HAIR}"/>'
    f'<ellipse cx="304" cy="220" rx="13" ry="18" fill="{HAIR}"/>'
    '<circle cx="203" cy="212" r="5" fill="#fff" stroke="none"/>'
    '<circle cx="299" cy="212" r="5" fill="#fff" stroke="none"/>'
)
SMILE_EYES = '<path d="M192 224 Q208 204 224 224 M288 224 Q304 204 320 224" fill="none" stroke-width="7"/>'
CALM_EYES = '<path d="M192 218 Q208 232 224 218 M288 218 Q304 232 320 218" fill="none" stroke-width="7"/>'

EXPRESSIONS = {
    "idle": BROWS + OPEN_EYES + BLUSH + '<path d="M240 262 Q256 274 272 262" fill="none"/>',
    "happy": BROWS + SMILE_EYES + BLUSH + '<path d="M234 256 Q256 290 278 256 Z" fill="#B4413B"/>',
    "hurt": (
        '<path d="M190 180 Q208 190 226 196 M286 196 Q304 190 322 180" fill="none"/>'
        '<path d="M194 208 L222 222 L194 236 M318 208 L290 222 L318 236" fill="none" stroke-width="7"/>'
        + BLUSH
        + '<path d="M236 270 Q244 260 252 270 Q260 280 268 270 Q274 262 278 268" fill="none"/>'
        '<path d="M356 150 Q368 170 356 180 Q344 170 356 150 Z" fill="#93C5FD"/>'
    ),
    "victory": (
        '<path d="M186 190 L228 180 M284 180 L326 190" fill="none" stroke-width="8"/>'
        + OPEN_EYES + BLUSH
        + '<path d="M228 254 Q256 296 284 254 Z" fill="#B4413B"/>'
        '<path d="M394 120 l8 18 l18 8 l-18 8 l-8 18 l-8 -18 l-18 -8 l18 -8 Z" fill="#FACC15" stroke-width="3"/>'
    ),
    "meditating": (
        '<path d="M190 192 Q208 186 226 192 M286 192 Q304 186 322 192" fill="none"/>'
        + CALM_EYES + BLUSH + '<path d="M246 264 L266 264" fill="none"/>'
    ),
}

ROBES = {
    "grey": ("#9AA0AA", "#F3F4F6", "#475569"),
    "jade": ("#2F8F83", "#E6F4F1", "#134E4A"),
    "crimson": ("#B4372F", "#FDE68A", "#7F1D1D"),
}

GRIP = f'<rect x="348" y="394" width="36" height="20" rx="9" fill="{SKIN}"/>'
WEAPONS = {
    "wooden-sword": (
        '<g transform="rotate(18 366 404)">'
        '<path d="M356 372 L356 192 L366 166 L376 192 L376 372 Z" fill="#C08A4F"/>'
        '<rect x="340" y="364" width="52" height="12" rx="5" fill="#7C4A1E"/>'
        '<rect x="358" y="376" width="16" height="58" rx="6" fill="#7C4A1E"/>'
        f"{GRIP}</g>"
    ),
    "steel-sword": (
        '<g transform="rotate(18 366 404)">'
        '<path d="M356 372 L356 170 L366 136 L376 170 L376 372 Z" fill="#D1D5DB"/>'
        '<path d="M366 160 L366 364" stroke="#F9FAFB" stroke-width="3"/>'
        '<path d="M334 362 Q366 376 398 362 L392 378 Q366 386 340 378 Z" fill="#D97706"/>'
        '<rect x="358" y="378" width="16" height="58" rx="6" fill="#7F1D1D"/>'
        '<path d="M366 436 L358 462 M366 436 L374 462" stroke="#B91C1C" stroke-width="5"/>'
        f"{GRIP}</g>"
    ),
    "feather-fan": (
        '<path d="M366 396 L300 262 Q366 214 432 262 Z" fill="#FAFAF9"/>'
        '<path d="M366 396 L322 252 M366 396 L346 236 M366 396 L366 232 M366 396 L386 236 M366 396 L410 252" '
        'fill="none" stroke-width="3" stroke="#A8A29E"/>'
        '<path d="M300 262 Q366 214 432 262" fill="none" stroke="#B45309" stroke-width="8"/>'
        '<rect x="358" y="392" width="16" height="44" rx="6" fill="#92400E"/>'
        f"{GRIP}"
    ),
}

HEADWEAR = {
    "headband": (
        '<path d="M146 174 Q256 136 366 174" fill="none" stroke="#B91C1C" stroke-width="16"/>'
        '<path d="M362 174 L410 152 M362 180 L404 206" fill="none" stroke="#B91C1C" stroke-width="10"/>'
    ),
    "scholar-hat": (
        '<rect x="118" y="76" width="96" height="10" rx="5" fill="#1F2937"/>'
        '<rect x="298" y="76" width="96" height="10" rx="5" fill="#1F2937"/>'
        '<path d="M208 112 L214 50 Q256 32 298 50 L304 112 Z" fill="#1F2937"/>'
        '<rect x="196" y="102" width="120" height="16" rx="6" fill="#374151"/>'
    ),
}

# From behind: swords are slung across the back, the fan is tucked into the sash
BACK_WEAPONS = {
    "wooden-sword": (
        '<g transform="rotate(-38 256 330)">'
        '<path d="M248 430 L248 230 L256 206 L264 230 L264 430 Z" fill="#C08A4F"/>'
        '<rect x="232" y="430" width="48" height="12" rx="5" fill="#7C4A1E"/>'
        '<rect x="248" y="442" width="16" height="48" rx="6" fill="#7C4A1E"/></g>'
    ),
    "steel-sword": (
        '<g transform="rotate(-38 256 330)">'
        '<rect x="244" y="214" width="24" height="216" rx="8" fill="#1F2937"/>'
        '<path d="M244 260 L268 260 M244 380 L268 380" stroke="#D97706" stroke-width="6"/>'
        '<path d="M226 428 Q256 440 286 428 L280 444 Q256 452 232 444 Z" fill="#D97706"/>'
        '<rect x="248" y="444" width="16" height="50" rx="6" fill="#7F1D1D"/></g>'
    ),
    "feather-fan": (
        '<g transform="rotate(-24 300 384)">'
        '<path d="M292 396 L292 300 Q304 288 316 300 L316 396 Z" fill="#FAFAF9"/>'
        '<path d="M298 392 L298 304 M304 392 L304 298 M310 392 L310 304" fill="none" stroke-width="2" stroke="#A8A29E"/>'
        '<rect x="294" y="392" width="20" height="30" rx="6" fill="#92400E"/></g>'
    ),
}

BACK_HEADWEAR = {
    "headband": (
        '<path d="M134 186 Q256 222 378 186" fill="none" stroke="#B91C1C" stroke-width="16"/>'
        '<circle cx="256" cy="206" r="11" fill="#B91C1C"/>'
        '<path d="M252 212 L232 270 M260 212 L282 266" fill="none" stroke="#B91C1C" stroke-width="10"/>'
    ),
    "scholar-hat": HEADWEAR["scholar-hat"],
}

AURA = svg(
    '<ellipse cx="256" cy="270" rx="236" ry="230" fill="url(#g)" stroke="none"/>'
    '<path d="M70 360 Q40 260 96 170 Q90 240 130 280 M442 360 Q472 260 416 170 Q422 240 382 280 '
    'M200 70 Q256 0 312 70 Q286 50 256 64 Q226 50 200 70" fill="#fff" stroke="none" opacity=".75"/>',
    '<radialGradient id="g" cx="50%" cy="52%" r="50%">'
    '<stop offset="0" stop-color="#fff" stop-opacity=".95"/>'
    '<stop offset=".7" stop-color="#fff" stop-opacity=".35"/>'
    '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>',
)

FRAMES = {
    "bamboo": (
        '<circle cx="256" cy="256" r="238" fill="none" stroke="#4D7C0F" stroke-width="28"/>'
        '<circle cx="256" cy="256" r="238" fill="none" stroke="#84CC16" stroke-width="16" '
        'stroke-dasharray="70 8" stroke-linecap="butt"/>'
    ),
    "cloud": (
        '<circle cx="256" cy="256" r="236" fill="none" stroke="#BAE6FD" stroke-width="22"/>'
        + "".join(
            f'<circle cx="{256 + 236 * c:.1f}" cy="{256 + 236 * s:.1f}" r="22" fill="#F0F9FF" stroke="#7DD3FC" stroke-width="4"/>'
            for c, s in [(1, 0), (0.707, 0.707), (0, 1), (-0.707, 0.707), (-1, 0), (-0.707, -0.707), (0, -1), (0.707, -0.707)]
        )
    ),
    "dragon": (
        '<circle cx="256" cy="256" r="240" fill="none" stroke="#B45309" stroke-width="24"/>'
        '<circle cx="256" cy="256" r="240" fill="none" stroke="#FACC15" stroke-width="10" '
        'stroke-dasharray="4 22" stroke-linecap="round"/>'
        '<circle cx="256" cy="256" r="220" fill="none" stroke="#B91C1C" stroke-width="6"/>'
        '<circle cx="256" cy="18" r="20" fill="#FDE68A" stroke="#B45309" stroke-width="5"/>'
    ),
}

RIVALS = {
    # Outer Sect Brat: spiky hair, brown robe, smug face, stick
    "brat": svg(
        body(hair="#5B3A1E", ribbon="#F59E0B", hair_extra=(
            '<path d="M150 150 L128 110 L176 130 L180 84 L214 118 L240 70 L262 112 L294 74 L304 120 '
            'L342 92 L340 140 L384 128 L362 170 Q330 140 256 140 Q182 140 150 150 Z" fill="#5B3A1E"/>'))
        + robe("#A16207", "#FEF3C7", "#78350F")
        + '<path d="M190 214 L226 214 M286 214 L322 214" fill="none" stroke-width="7"/>'
        '<ellipse cx="210" cy="224" rx="10" ry="8" fill="#2B2118"/><ellipse cx="306" cy="224" rx="10" ry="8" fill="#2B2118"/>'
        '<path d="M188 190 L228 196 M284 196 L324 188" fill="none"/>'
        '<path d="M238 266 Q262 270 280 256" fill="none"/>'
        + BLUSH
        + '<g transform="rotate(30 366 404)"><rect x="358" y="230" width="16" height="200" rx="7" fill="#92400E"/>'
        + GRIP + "</g>"
    ),
    # Inner Sect Elder: grey hair, long beard, azure robe, stern
    "elder": svg(
        body(hair="#D1D5DB", ribbon="#1D4ED8")
        + robe("#1E40AF", "#DBEAFE", "#172554")
        + '<path d="M184 194 L228 202 M284 202 L328 194" fill="none" stroke="#9CA3AF" stroke-width="10"/>'
        '<path d="M194 222 L222 222 M290 222 L318 222" fill="none" stroke-width="7"/>'
        '<path d="M206 262 Q256 250 306 262 Q300 330 256 372 Q212 330 206 262 Z" fill="#F3F4F6"/>'
        '<path d="M226 258 Q256 246 286 258" fill="none" stroke="#9CA3AF" stroke-width="8"/>'
    ),
    # Demonic Cult Master: dark robe, crimson half-mask, glowing eyes, crimson aura flames
    "cult-master": svg(
        '<path d="M96 440 Q60 300 120 200 Q112 280 150 300 M416 440 Q452 300 392 200 Q400 280 362 300" '
        'fill="#DC2626" stroke="none" opacity=".55"/>'
        + body(hair="#111827", ribbon="#DC2626")
        + robe("#3B0764", "#DC2626", "#111827")
        + '<path d="M160 196 Q256 176 352 196 L346 242 Q300 252 256 236 Q212 252 166 242 Z" fill="#991B1B"/>'
        '<path d="M190 216 L226 224 M286 224 L322 216" fill="none" stroke="#FCA5A5" stroke-width="9"/>'
        '<path d="M236 272 Q256 264 276 272" fill="none"/>'
    ),
}


def write(rel: str, content: str):
    path = OUT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content)


write("base/body.svg", svg(body()))
write("base/torso.svg", svg(body(legs=False)))
write("base/leg-left.svg", svg(FOOT_L + TROUSER_L))
write("base/leg-right.svg", svg(FOOT_R + TROUSER_R))
write("back/body.svg", svg(back_body()))
for name, colors in ROBES.items():
    write(f"back/robe/{name}.svg", svg(back_robe(*colors)))
for name, layer in BACK_WEAPONS.items():
    write(f"back/weapon/{name}.svg", svg(layer))
for name, layer in BACK_HEADWEAR.items():
    write(f"back/head/{name}.svg", svg(layer))
for name, layer in EXPRESSIONS.items():
    write(f"expr/{name}.svg", svg(layer))
for name, colors in ROBES.items():
    write(f"robe/{name}.svg", svg(robe(*colors)))
for name, layer in WEAPONS.items():
    write(f"weapon/{name}.svg", svg(layer))
for name, layer in HEADWEAR.items():
    write(f"head/{name}.svg", svg(layer))
write("aura/aura.svg", AURA)
for name, layer in FRAMES.items():
    write(f"frame/{name}.svg", svg(layer))
for name, content in RIVALS.items():
    write(f"rival/{name}.svg", content)
print(sorted(str(p.relative_to(OUT)) for p in OUT.rglob("*.svg")))
