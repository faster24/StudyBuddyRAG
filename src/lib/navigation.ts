import type { ComponentType } from "react"
import { BookOpenCheck, CalendarClock, CalendarDays, FileQuestion, Layers3, LayoutDashboard, Library, Mail, MessageCircleMore, NotebookPen, Plug, Repeat, School, Settings, ShieldCheck, SquareKanban } from "lucide-react"

export type NavItem = {
    title: string
    href: string
    icon: ComponentType<{ className?: string }>
    description: string
    // Shown only to admins in the sidebar
    adminOnly?: boolean
    // Reached from another page, so left out of the sidebar
    notInSidebar?: boolean
    // Shown in the sidebar only once Google Classroom is connected
    needsClassroom?: boolean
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
            { title: "Overview", href: "/dashboard", icon: LayoutDashboard, description: "Your progress at a glance" },
            { title: "Chat", href: "/chat", icon: MessageCircleMore, description: "Ask your AI tutor anything" },
            { title: "Notebook", href: "/notebook", icon: NotebookPen, description: "Write and organise your own notes" },
            { title: "Flashcards", href: "/review", icon: Repeat, description: "Cards due today, spaced over time" },
            { title: "Exam plans", href: "/plans", icon: CalendarClock, description: "Pace your notes to an exam date" },
            { title: "Calendar", href: "/calendar", icon: CalendarDays, description: "Classes, study time, exams and reviews" },
            { title: "Task board", href: "/tasks", icon: SquareKanban, description: "What to do, what you're doing and what's done" },
            { title: "Mail", href: "/mail", icon: Mail, description: "Dates found in your mail, and help with replies" },
            { title: "Classroom", href: "/classroom", icon: School, description: "Homework and announcements from your classes", needsClassroom: true },
            { title: "New Flashcards", href: "/flashcards", icon: Layers3, description: "Write your own cards or generate them", notInSidebar: true },
            { title: "Generate Quiz", href: "/generate-questions", icon: FileQuestion, description: "Create a practice quiz on any topic", notInSidebar: true },
            { title: "Quizzes", href: "/my-quizzes", icon: BookOpenCheck, description: "Take quizzes and track scores" },
        ],
    },
    {
        label: "Library",
        items: [
            { title: "Knowledge Base", href: "/knowledge-base", icon: Library, description: "Upload notes the tutor can use" },
        ],
    },
    {
        label: "Account",
        items: [
            { title: "Integrations", href: "/integrations", icon: Plug, description: "Connect your mail and other services" },
            { title: "Settings", href: "/settings", icon: Settings, description: "Profile and preferences" },
            { title: "Admin", href: "/admin", icon: ShieldCheck, description: "Beta spend, invites and users", adminOnly: true },
        ],
    },
]

export const navItems: NavItem[] = navGroups.flatMap((group) => group.items)

// Nested routes (e.g. /my-quizzes/:id) belong to their parent section
export const isNavItemActive = (item: NavItem, pathname: string): boolean =>
    pathname === item.href || pathname.startsWith(`${item.href}/`)

export const findNavItem = (pathname: string): NavItem | undefined =>
    navItems.find((item) => isNavItemActive(item, pathname))
