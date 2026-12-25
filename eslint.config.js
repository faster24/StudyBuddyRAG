import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  // The backend is its own repository. Linting its venv takes gigabytes and has frozen a 7 GB computer
  globalIgnores(['dist', 'public/obsidian-plugin', 'nerd-RAG-backend']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    // Use `confirm` and `askText` from src/lib/dialogs.ts instead of the browser's own pop-ups
    rules: { 'no-alert': 'error' },
  },
])
