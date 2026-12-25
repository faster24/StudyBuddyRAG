// Questions in the app's own dialog, asked from anywhere, like `toast`. <Dialogs> in App.tsx draws them.

type Shared = {
    title: string
    description?: string
    // Names what happens, such as "Delete". Never "OK"
    action: string
    // For deleting or losing something: a red button, and the keyboard starts on Cancel
    destructive?: boolean
}
export type ConfirmQuestion = Shared & { cancel?: string }
export type TextQuestion = Shared & {
    label: string
    value?: string
    maxLength?: number
    // Whether an empty answer is allowed
    optional?: boolean
    // The button stays off until exactly this is typed
    mustMatch?: string
}
export type Question = { id: number; open: boolean; returnTo: Element | null } & ({ confirm: ConfirmQuestion; text?: never } | { text: TextQuestion; confirm?: never })

let current: Question | null = null
let resolve: ((value: string | null) => void) | null = null
let lastId = 0
const listeners = new Set<() => void>()

const show = (next: Question | null) => {
    current = next
    listeners.forEach((l) => l())
}

export const dialogStore = {
    subscribe: (listener: () => void) => {
        listeners.add(listener)
        return () => void listeners.delete(listener)
    },
    get: () => current,
}

/** Answers the open question. Null means no. The question stays, closed, so it can fade out. */
export function answer(value: string | null) {
    const done = resolve
    resolve = null
    if (current?.open) show({ ...current, open: false })
    done?.(value)
}

// Where the keyboard goes afterwards. A menu item is gone by then, so the button that opened its menu is used
function focused(): Element | null {
    const active = document.activeElement
    const opener = active?.closest("[role=menu]")?.getAttribute("aria-labelledby")
    return opener ? document.getElementById(opener) : active
}

function ask(question: { confirm: ConfirmQuestion } | { text: TextQuestion }): Promise<string | null> {
    answer(null) // a question that is still open counts as no
    return new Promise((r) => {
        resolve = r
        show({ id: ++lastId, open: true, returnTo: focused(), ...question })
    })
}

/** Asks a yes/no question. Closing it any other way means no. */
export const confirm = async (question: ConfirmQuestion): Promise<boolean> => (await ask({ confirm: question })) !== null

/** Asks for one line of text, trimmed. Null means the student changed their mind. */
export const askText = (question: TextQuestion): Promise<string | null> => ask({ text: question })

export const confirmDiscard = () => confirm({
    title: "Discard your changes?", description: "What you changed here hasn't been saved.", action: "Discard changes", cancel: "Keep editing", destructive: true,
})
