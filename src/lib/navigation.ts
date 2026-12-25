import type { ComponentType } from "react"
import { BookOpenCheck, CalendarClock, CalendarDays, FileQuestion, Layers3, LayoutDashboard, Library, Mail, MessageSquareText, NotebookPen, Plug, Repeat, Settings, ShieldCheck } from "lucide-react"

import type { Tint } from "@/lib/tints"

export type NavItem = {
    title: string
    href: string
    icon: ComponentType<{ className?: string }>
    description: string
    tint: Tint
    // Shown only to admins in the sidebar
    adminOnly?: boolean
    // Reached from another page, so left out of the sidebar
    notInSidebar?: boolean
}

export type NavGroup = {
    label: string
    items: NavItem[]
}

// Single source for page names, so the sidebar, top bar and dashboard never disagree
export const navGroups: NavGroup[] = [
    {
        label: "Study",
        items: [
            { title: "Overview", href: "/dashboard", icon: LayoutDashboard, tint: "blue", description: "Your progress at a glance" },
            { title: "Study with AI", href: "/chat", icon: MessageSquareText, tint: "blue", description: "Ask your AI tutor anything" },
            { title: "Notebook", href: "/notebook", icon: NotebookPen, tint: "mint", description: "Write and organise your own notes" },
            { title: "Flashcards", href: "/review", icon: Repeat, tint: "yellow", description: "Cards due today, spaced over time" },
            { title: "Exam plans", href: "/plans", icon: CalendarClock, tint: "grape", description: "Pace your notes to an exam date" },
            { title: "Calendar", href: "/calendar", icon: CalendarDays, tint: "sky", description: "Classes, study time, exams and reviews" },
            { title: "Mail", href: "/mail", icon: Mail, tint: "sky", description: "Dates found in your mail, and help with replies" },
            { title: "New Flashcards", href: "/flashcards", icon: Layers3, tint: "yellow", description: "Write your own cards or generate them", notInSidebar: true },
            { title: "Generate Quiz", href: "/generate-questions", icon: FileQuestion, tint: "coral", description: "Create a practice quiz on any topic", notInSidebar: true },
            { title: "My Quizzes", href: "/my-quizzes", icon: BookOpenCheck, tint: "coral", description: "Take quizzes and track scores" },
        ],
    },
    {
        label: "Library",
        items: [
            { title: "Knowledge Base", href: "/knowledge-base", icon: Library, tint: "mint", description: "Upload notes the tutor can use" },
        ],
    },
    {
        label: "Account",
        items: [
            { title: "Integrations", href: "/integrations", icon: Plug, tint: "blue", description: "Connect your mail and other services" },
            { title: "Settings", href: "/settings", icon: Settings, tint: "blue", description: "Profile and preferences" },
            { title: "Admin", href: "/admin", icon: ShieldCheck, tint: "blue", description: "Beta spend, invites and users", adminOnly: true },
        ],
    },
]

export const navItems: NavItem[] = navGroups.flatMap((group) => group.items)

// Nested routes (e.g. /my-quizzes/:id) belong to their parent section
export const isNavItemActive = (item: NavItem, pathname: string): boolean =>
    pathname === item.href || pathname.startsWith(`${item.href}/`)

export const findNavItem = (pathname: string): NavItem | undefined =>
    navItems.find((item) => isNavItemActive(item, pathname))
