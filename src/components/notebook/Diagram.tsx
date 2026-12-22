import { useEffect, useState } from "react"

import { useTheme } from "@/components/theme-context"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { DiagramLoadError, drawDiagram, type Drawing } from "@/lib/diagram"

const TYPING_PAUSE = 300

type DiagramProps = {
    code: string
    // Offered beside Mermaid's message when the text can't be drawn
    fix?: (error: string) => React.ReactNode
}

/** Mermaid text as a picture, or the text with the reason it can't be drawn. */
export default function Diagram({ code, fix }: DiagramProps) {
    const { theme } = useTheme()
    const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
    const [tries, setTries] = useState(0)
    const [result, setResult] = useState<{ key: string; drawing?: Drawing; error?: string; notLoaded?: boolean } | null>(null)
    const key = `${dark}:${tries}:${code}`

    useEffect(() => {
        let active = true
        const timer = setTimeout(() => {
            drawDiagram(code, dark).then(
                (drawing) => active && setResult({ key, drawing }),
                (err: unknown) => active && setResult({ key, error: err instanceof Error ? err.message : String(err), notLoaded: err instanceof DiagramLoadError }),
            )
        }, result ? TYPING_PAUSE : 0)
        return () => {
            active = false
            clearTimeout(timer)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `result` only says whether this is the first drawing
    }, [key, code, dark])

    // The last picture stays while the next is drawn, so typing doesn't make it flicker
    if (!result) return <Skeleton className="h-40 w-full" />
    if (result.drawing) {
        const { src, width, height } = result.drawing
        return <img src={src} width={width} height={height} alt="Diagram" draggable={false} className="mx-auto h-auto max-w-full" />
    }
    return (
        <div className="space-y-2">
            <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">{code}</pre>
            {result.notLoaded ? (
                <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
                    {result.error} <Button type="button" size="sm" variant="outline" onClick={() => setTries((n) => n + 1)}>Try again</Button>
                </div>
            ) : (
                <>
                    <p role="alert" className="break-words text-sm text-destructive">This diagram can't be drawn. {result.error}</p>
                    {fix?.(result.error ?? "")}
                </>
            )}
        </div>
    )
}
