import type { Deck } from "@/types/type.ts"

type DeckSelectProps = {
    id: string
    decks: Deck[] | null
    // "" is every deck when `all` is given, and General otherwise
    value: string
    onChange: (id: string) => void
    all?: string
    count?: "total" | "due"
    disabled?: boolean
}

export default function DeckSelect({ id, decks, value, onChange, all, count, disabled }: DeckSelectProps) {
    return (
        <select id={id} value={value} disabled={disabled || !decks} onChange={(e) => onChange(e.target.value)}
                className="flex h-9 w-full min-w-0 rounded-md border border-input bg-card px-3 py-1 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm">
            {all ? <option value="">{all}</option> : null}
            {decks?.map((deck) => (
                <option key={deck.id} value={!all && deck.is_general ? "" : deck.id}>{deck.name}{count ? ` (${deck[count]})` : ""}</option>
            ))}
        </select>
    )
}
