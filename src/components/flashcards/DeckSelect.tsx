import { Select } from "@/components/ui/select"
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
        <Select id={id} value={value} disabled={disabled || !decks} onChange={(e) => onChange(e.target.value)}>
            {all ? <option value="">{all}</option> : null}
            {decks?.map((deck) => (
                <option key={deck.id} value={!all && deck.is_general ? "" : deck.id}>{deck.name}{count ? ` (${deck[count]})` : ""}</option>
            ))}
        </Select>
    )
}
