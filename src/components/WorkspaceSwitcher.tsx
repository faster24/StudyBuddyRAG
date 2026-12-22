import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { Check, ChevronsUpDown, FolderOpen, Plus, Settings2 } from "lucide-react"

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar"
import { WORKSPACES_UPDATED_EVENT } from "@/lib/events"
import { getWorkspaceId, setWorkspaceId, useWorkspaceKey } from "@/lib/workspace"
import WorkspaceService from "@/services/workspaceService"
import type { Workspace } from "@/types/type.ts"

// A detail page belongs to the old workspace, so a switch goes to its list instead
const DETAIL_PAGES: [RegExp, string][] = [
    [/^\/my-quizzes\/.+/, "/my-quizzes"],
    [/^\/knowledge-base\/.+/, "/knowledge-base"],
]

export default function WorkspaceSwitcher() {
    const navigate = useNavigate()
    const location = useLocation()
    useWorkspaceKey() // re-render on a switch, to move the check mark
    const [workspaces, setWorkspaces] = useState<Workspace[]>([])

    useEffect(() => {
        let active = true
        const load = () => {
            WorkspaceService.list()
                .then((all) => {
                    if (!active) return
                    const open = all.filter((w) => !w.archived)
                    setWorkspaces(open)
                    const stored = getWorkspaceId()
                    if (!open.some((w) => w.id === stored)) {
                        // Nothing stored means General already, so record it quietly; a stale id (archived,
                        // deleted, another account's) was failing requests, so switch for real.
                        const general = open.find((w) => w.is_default) ?? open[0]
                        setWorkspaceId(general?.id ?? null, stored === null)
                    }
                })
                .catch(() => active && setWorkspaces([]))
        }
        load()
        window.addEventListener(WORKSPACES_UPDATED_EVENT, load)
        return () => {
            active = false
            window.removeEventListener(WORKSPACES_UPDATED_EVENT, load)
        }
    }, [])

    const currentId = getWorkspaceId()
    const current = workspaces.find((w) => w.id === currentId) ?? workspaces.find((w) => w.is_default)

    const switchTo = (id: string) => {
        if (id === currentId) return
        setWorkspaceId(id)
        const detail = DETAIL_PAGES.find(([pattern]) => pattern.test(location.pathname))
        if (detail) navigate(detail[1])
    }

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            tooltip={current ? `Workspace: ${current.name}` : "Workspace"}
                            aria-label={`Workspace: ${current?.name ?? "loading"}. Switch workspace`}
                        >
                            <FolderOpen className="size-4" />
                            <div className="flex min-w-0 flex-1 flex-col leading-tight">
                                <span className="text-[11px] uppercase tracking-wide text-sidebar-foreground/60">Workspace</span>
                                <span className="truncate text-sm font-medium">{current?.name ?? "…"}</span>
                            </div>
                            <ChevronsUpDown className="size-4 opacity-60" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-60">
                        <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
                        {workspaces.map((w) => (
                            <DropdownMenuItem key={w.id} onSelect={() => switchTo(w.id)}>
                                <span className="flex-1 truncate">{w.name}</span>
                                {w.id === current?.id ? <Check className="size-4" aria-label="Current workspace" /> : null}
                            </DropdownMenuItem>
                        ))}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => navigate("/settings?new-workspace=1#workspaces")}>
                            <Plus className="size-4" /> New workspace
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => navigate("/settings#workspaces")}>
                            <Settings2 className="size-4" /> Manage workspaces
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    )
}
