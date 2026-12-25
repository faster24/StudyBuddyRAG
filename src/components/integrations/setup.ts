/** How far the student is in connecting an Obsidian vault. */
export type Setup = {
    step: 1 | 2 | 3
    workspace: string
    code: { workspace: string; text: string } | null
    installed: { vault: string; enabled: boolean } | null
}

export const NEW_SETUP: Setup = { step: 1, workspace: "", code: null, installed: null }
