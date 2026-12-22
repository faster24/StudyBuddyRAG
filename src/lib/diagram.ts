// Turns Mermaid text into a picture. Mermaid is large, so it loads with the first diagram.
let queue: Promise<unknown> = Promise.resolve()
let count = 0

export type Drawing = { src: string; width: number; height: number }

/** Mermaid itself couldn't be loaded, so the diagram's text may be fine. */
export class DiagramLoadError extends Error {}

const LOCKED = ["secure", "securityLevel", "startOnLoad", "maxTextSize", "maxEdges", "suppressErrorRendering", "flowchart",
    "theme", "themeCSS", "themeVariables", "fontFamily", "altFontFamily"]

async function draw(code: string, dark: boolean): Promise<Drawing> {
    const { default: mermaid } = await import("mermaid").catch(() => {
        throw new DiagramLoadError("Diagrams couldn't be loaded.")
    })
    mermaid.initialize({
        startOnLoad: false, securityLevel: "strict", suppressErrorRendering: true,
        theme: dark ? "dark" : "default",
        secure: LOCKED, // settings written inside a diagram can't change these
    })
    const { svg } = await mermaid.render(`diagram-${++count}`, code)
    const [, width = "400", height = "200"] = /viewBox="\S+ \S+ ([\d.]+) ([\d.]+)"/.exec(svg) ?? []
    // Shown as an image: unlike an SVG in the page, it can't run scripts, load anything or be clicked
    return { src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, width: Math.ceil(Number(width)), height: Math.ceil(Number(height)) }
}

/** One at a time, because Mermaid's settings are shared by every diagram. */
export function drawDiagram(code: string, dark: boolean): Promise<Drawing> {
    const result = queue.then(() => draw(code, dark))
    queue = result.catch(() => {})
    return result
}
