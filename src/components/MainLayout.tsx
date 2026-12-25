import { Outlet } from "react-router-dom"

import { AppSidebar } from "@/components/AppSidebar"
import Navbar from "@/components/NavBar"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { useClassroomSync } from "@/hooks/use-classroom-sync"
import { useEventReminders } from "@/hooks/use-event-reminders"
import { useMailCheck } from "@/hooks/use-mail-check"
import { useWorkspaceKey } from "@/lib/workspace"

export default function MainLayout() {
    const workspaceKey = useWorkspaceKey()
    useEventReminders()
    useMailCheck()
    useClassroomSync()
    return (
        <SidebarProvider>
            <div className="flex min-h-screen w-full bg-muted/20 transition-colors duration-300">
                <AppSidebar />
                <SidebarInset className="min-w-0">
                    <Navbar leftSlot={<SidebarTrigger className="hidden md:inline-flex" />} />
                    <div className="flex-1 min-w-0 px-4 pb-6 pt-4 md:px-6 md:pt-6">
                        {/* Keyed on the workspace so every page reloads its data after a switch */}
                        <Outlet key={workspaceKey} />
                    </div>
                </SidebarInset>
            </div>
        </SidebarProvider>
    )
}
