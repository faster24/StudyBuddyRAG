import type { ComponentType, ReactNode } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"

type IntegrationRowProps = {
    icon: ComponentType<{ className?: string }>
    name: string
    // What it's for, shown at the top of the panel
    description: string
    // One line under the name
    summary: ReactNode
    status?: "connected" | "reconnect"
    // Opens the panel. Without it the row has nothing to open
    action?: "Set up" | "Manage" | "Reconnect"
    // Shown in place of the button, such as Retry
    instead?: ReactNode
    children?: ReactNode
}

/** One service: a short row on the page, with its setup and settings in a side panel. */
export default function IntegrationRow({ icon: Icon, name, description, summary, status, action, instead, children }: IntegrationRowProps) {
    return (
        <li className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted" aria-hidden="true"><Icon className="size-5" /></span>
            <div className="min-w-0 flex-1 basis-40">
                <h2 className="flex flex-wrap items-center gap-2 font-medium">
                    {name}
                    {status ? <Badge variant={status === "reconnect" ? "destructive" : "secondary"}>{status === "reconnect" ? "Reconnect needed" : "Connected"}</Badge> : null}
                </h2>
                <div className="break-words text-sm text-muted-foreground">{summary}</div>
            </div>
            {instead ?? (action ? (
                <Sheet>
                    <SheetTrigger asChild>
                        <Button type="button" className="h-10" variant={action === "Manage" ? "outline" : "default"} aria-label={`${action} ${name}`}>{action}</Button>
                    </SheetTrigger>
                    <SheetContent className="w-full space-y-6 overflow-y-auto sm:max-w-md">
                        <SheetHeader className="pr-6 text-left">
                            <SheetTitle className="flex items-center gap-2"><Icon className="size-5" /> {name}</SheetTitle>
                            <SheetDescription>{description}</SheetDescription>
                        </SheetHeader>
                        {children}
                    </SheetContent>
                </Sheet>
            ) : null)}
        </li>
    )
}
