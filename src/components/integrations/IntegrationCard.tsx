import type { ReactNode } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"

type IntegrationCardProps = {
    // Address of the service's own logo
    logo: string
    name: string
    // What it's for, shown at the top of the panel
    description: string
    // One line under the name
    summary: ReactNode
    status?: "connected" | "reconnect"
    // Opens the panel. Without it the card has nothing to open
    action?: "Set up" | "Manage" | "Reconnect"
    // Shown in place of the button, such as Retry
    instead?: ReactNode
    children?: ReactNode
}

/** One service: a small card on the page, with its setup and settings in a side panel. */
export default function IntegrationCard({ logo, name, description, summary, status, action, instead, children }: IntegrationCardProps) {
    return (
        <li className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground shadow">
            <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted" aria-hidden="true"><img src={logo} alt="" className="size-6 object-contain" /></span>
                <h2 className="min-w-0 flex-1 font-medium">{name}</h2>
                {status ? <Badge variant={status === "reconnect" ? "destructive" : "secondary"}>{status === "reconnect" ? "Reconnect needed" : "Connected"}</Badge> : null}
            </div>
            <div className="break-words text-sm text-muted-foreground">{summary}</div>
            {/* At the bottom, so buttons line up when one card has more text */}
            <div className="mt-auto">
                {instead ?? (action ? (
                    <Sheet>
                        <SheetTrigger asChild>
                            <Button type="button" className="h-10" variant={action === "Manage" ? "outline" : "default"} aria-label={`${action} ${name}`}>{action}</Button>
                        </SheetTrigger>
                        <SheetContent className="w-full space-y-6 overflow-y-auto sm:max-w-md">
                            <SheetHeader className="pr-6 text-left">
                                <SheetTitle className="flex items-center gap-2"><img src={logo} alt="" className="size-6 object-contain" /> {name}</SheetTitle>
                                <SheetDescription>{description}</SheetDescription>
                            </SheetHeader>
                            {children}
                        </SheetContent>
                    </Sheet>
                ) : null)}
            </div>
        </li>
    )
}
