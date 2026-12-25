// Each area of the app keeps one colour everywhere; see DESIGN.md
export type Tint = "blue" | "yellow" | "coral" | "mint" | "sky" | "grape"

// Whole class names, so Tailwind can find them
export const TINTS: Record<Tint, { surface: string; icon: string }> = {
    blue: { surface: "bg-secondary", icon: "text-primary" },
    yellow: { surface: "bg-tint-yellow", icon: "text-tint-yellow-ink" },
    coral: { surface: "bg-tint-coral", icon: "text-tint-coral-ink" },
    mint: { surface: "bg-tint-mint", icon: "text-tint-mint-ink" },
    sky: { surface: "bg-tint-sky", icon: "text-tint-sky-ink" },
    grape: { surface: "bg-tint-grape", icon: "text-tint-grape-ink" },
}
