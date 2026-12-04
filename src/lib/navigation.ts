import type { ComponentType } from "react"
import { BookOpenCheck, FileQuestion, Layers3, LayoutDashboard, Library, MessageSquareText, Settings, Shirt } from "@/lib/icons"

export type NavItem = {
    title: string
    /** Plain-language name shown under the in-world title */
    hint: string
    href: string
    icon: ComponentType<{ className?: string }>
    description: string
}

export type NavGroup = {
    label: string
    items: NavItem[]
}

// Single source for page names, so the sidebar, top bar and dashboard never disagree
export const navGroups: NavGroup[] = [
    {
        label: "Training",
        items: [
            { title: "Sect Hall", hint: "Overview", href: "/dashboard", icon: LayoutDashboard, description: "Your progress at a glance" },
            { title: "Elder's Counsel", hint: "Study with AI", href: "/chat", icon: MessageSquareText, description: "Ask your AI tutor anything" },
            { title: "Meditation Cave", hint: "Flashcards", href: "/flashcards", icon: Layers3, description: "Generate cards to review key ideas" },
            { title: "Challenge Board", hint: "Generate quiz", href: "/generate-questions", icon: FileQuestion, description: "Create a practice quiz on any topic" },
            { title: "Duel Records", hint: "My quizzes", href: "/my-quizzes", icon: BookOpenCheck, description: "Take quizzes and track scores" },
        ],
    },
    {
        label: "Archives",
        items: [
            { title: "Library Pavilion", hint: "Your notes", href: "/knowledge-base", icon: Library, description: "Upload notes the tutor can use" },
        ],
    },
    {
        label: "Quarters",
        items: [
            { title: "Wardrobe", hint: "Gear & loot", href: "/wardrobe", icon: Shirt, description: "Equip gear and view your loot" },
            { title: "Inner Chamber", hint: "Settings", href: "/settings", icon: Settings, description: "Profile and preferences" },
        ],
    },
]

export const navItems: NavItem[] = navGroups.flatMap((group) => group.items)

// Nested routes (e.g. /my-quizzes/:id) belong to their parent section
export const isNavItemActive = (item: NavItem, pathname: string): boolean =>
    pathname === item.href || pathname.startsWith(`${item.href}/`)

export const findNavItem = (pathname: string): NavItem | undefined =>
    navItems.find((item) => isNavItemActive(item, pathname))
