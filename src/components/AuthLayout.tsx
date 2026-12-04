import type { ReactNode } from "react"
import { GraduationCap } from "@/lib/icons"

import Disciple from "@/components/Disciple"
import Landscape, { SectGate } from "@/components/Landscape"
import { ModeToggle } from "@/components/ModeToggle.tsx"

// Sign-in / sign-up as the Sect Gate: night mountains, a temple gate, and the form standing in its doorway
export default function AuthLayout({ children }: { children: ReactNode }) {
    return (
        <div className="relative min-h-dvh overflow-hidden bg-background">
            <Landscape />
            <SectGate className="absolute bottom-0 left-1/2 hidden w-[min(1100px,130vw)] -translate-x-1/2 sm:block" />

            <header className="relative z-10 flex items-center justify-between p-4 sm:p-6">
                <div className="flex items-center gap-2.5">
                    <div className="flex size-10 items-center justify-center rounded-xl border border-gold/40 bg-card/70 text-primary backdrop-blur" aria-hidden="true">
                        <GraduationCap className="size-5" />
                    </div>
                    <div className="leading-tight">
                        <p className="font-display text-lg font-semibold tracking-wide">StudyBuddy</p>
                        <p className="text-xs text-gold">Path of the Scholar</p>
                    </div>
                </div>
                <ModeToggle />
            </header>

            <main className="relative z-10 flex min-h-[calc(100dvh-160px)] items-end justify-center px-4 pb-16 sm:pb-[9vh]">
                {/* Positioned beside the form so the form itself stays centred in the gate */}
                <div className="relative flex w-full max-w-md justify-center">
                    <div className="absolute bottom-4 right-full mr-6 hidden flex-col items-center gap-2 xl:flex" aria-hidden="true">
                        <p className="lacquer whitespace-nowrap rounded-xl border bg-card px-4 py-2 text-sm">Welcome, traveller!</p>
                        <Disciple equipped={{ robe: "grey", weapon: "wooden-sword" }} expression="happy" className="size-40" label="" />
                    </div>
                    {children}
                </div>
            </main>

            <footer className="relative z-10 pb-3 text-center text-xs text-muted-foreground sm:absolute sm:inset-x-0 sm:bottom-0">
                Icons by{" "}
                <a href="https://game-icons.net" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
                    game-icons.net
                </a>{" "}
                (
                <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
                    CC BY 3.0
                </a>
                )
            </footer>
        </div>
    )
}
