import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import Disciple from "@/components/Disciple"
import { Button } from "@/components/ui/button"
import { useProgress } from "@/hooks/useProgress"
import { BREAKTHROUGH_EVENT } from "@/lib/progress"
import type { Realm } from "@/types/type.ts"

const REALM_AURA: Record<string, string> = {
    body_tempering: "jade",
    qi_condensation: "jade",
    foundation: "azure",
    core_formation: "gold",
    nascent_soul: "violet",
}

/** Full-screen moment when the learner reaches a new realm stage. Mounted once in the layout. */
export default function Breakthrough() {
    const [realm, setRealm] = useState<Realm | null>(null)
    const { progress } = useProgress()
    const reduceMotion = useReducedMotion()
    const closeRef = useRef<HTMLButtonElement>(null)

    useEffect(() => {
        const onBreakthrough = (event: Event) => setRealm((event as CustomEvent<Realm>).detail)
        window.addEventListener(BREAKTHROUGH_EVENT, onBreakthrough)
        return () => window.removeEventListener(BREAKTHROUGH_EVENT, onBreakthrough)
    }, [])

    useEffect(() => {
        if (!realm) {
            return
        }
        closeRef.current?.focus()
        const onKey = (event: KeyboardEvent) => event.key === "Escape" && setRealm(null)
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [realm])

    return (
        <AnimatePresence>
            {realm ? (
                <motion.div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="breakthrough-title"
                    className="fixed inset-0 z-50 grid place-items-center bg-background/85 p-6 backdrop-blur-sm"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setRealm(null)}
                >
                    <motion.div
                        className="flex max-w-sm flex-col items-center gap-4 text-center"
                        initial={reduceMotion ? false : { scale: 0.6, y: 20 }}
                        animate={{ scale: 1, y: 0 }}
                        transition={{ type: "spring", stiffness: 180, damping: 14 }}
                        onClick={(event) => event.stopPropagation()}
                    >
                        <motion.div
                            animate={reduceMotion ? undefined : { rotate: [0, -3, 3, 0], scale: [1, 1.05, 1] }}
                            transition={{ duration: 1.6, repeat: Infinity }}
                        >
                            <Disciple
                                equipped={{ ...progress?.equipped, aura: progress?.equipped.aura ?? REALM_AURA[realm.key] }}
                                expression="victory"
                                className="size-48"
                            />
                        </motion.div>
                        <p className="text-sm font-semibold uppercase tracking-widest text-primary">Breakthrough!</p>
                        <h2 id="breakthrough-title" className="text-3xl font-bold tracking-tight">
                            {realm.name}
                            <span className="block text-lg font-medium text-muted-foreground">{realm.stage} stage</span>
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Your Qi gathers and your foundation deepens. New gear may await in your wardrobe.
                        </p>
                        <Button ref={closeRef} type="button" onClick={() => setRealm(null)}>
                            Continue cultivating
                        </Button>
                    </motion.div>
                </motion.div>
            ) : null}
        </AnimatePresence>
    )
}
