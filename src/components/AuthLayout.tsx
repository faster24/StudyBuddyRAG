import { type ReactNode, useState } from "react"
import { GraduationCap } from "lucide-react"

import IndexCard from "@/components/IndexCard"
import { ModeToggle } from "@/components/ModeToggle.tsx"
import { Button } from "@/components/ui/button"

// Split layout for sign-in / sign-up: a card to try on large screens, form always visible
export default function AuthLayout({ children }: { children: ReactNode }) {
    const [shown, setShown] = useState(false)
    return (
        <div className="grid min-h-dvh lg:grid-cols-2">
            <aside className="hidden bg-secondary p-10 lg:flex lg:flex-col lg:justify-between lg:gap-10">
                <div className="flex items-center gap-2.5">
                    <GraduationCap className="size-6 text-primary" aria-hidden="true" />
                    <span className="text-lg font-bold tracking-tight">StudyBuddy</span>
                </div>
                <div className="w-full max-w-lg space-y-8">
                    <p className="text-balance text-4xl font-bold leading-tight tracking-tight">
                        Your notes, turned into questions you can practise.
                    </p>
                    <IndexCard top={<span>Chemistry</span>} question="Why does ice float on water?" under={2}>
                        {/* Fixed height, so showing the answer doesn't move the page */}
                        <div className="flex min-h-24 items-start text-pretty" aria-live="polite">
                            {shown ? (
                                <p>
                                    Hydrogen bonds hold the molecules in ice in an open lattice, further apart than in liquid
                                    water. Ice is less dense, so it floats.
                                </p>
                            ) : (
                                <Button type="button" onClick={() => setShown(true)}>Show answer</Button>
                            )}
                        </div>
                    </IndexCard>
                </div>
                <p className="max-w-lg text-secondary-foreground">
                    Upload your notes to get flashcards, quizzes and a tutor that answers from them. For exams from IGCSE to university.
                </p>
            </aside>

            <main className="relative flex flex-col items-center justify-center gap-6 p-4 sm:p-8">
                <div className="absolute right-4 top-4">
                    <ModeToggle />
                </div>
                <div className="flex items-center gap-2 lg:hidden">
                    <GraduationCap className="size-6 text-primary" aria-hidden="true" />
                    <span className="text-lg font-bold tracking-tight">StudyBuddy</span>
                </div>
                {children}
            </main>
        </div>
    )
}
