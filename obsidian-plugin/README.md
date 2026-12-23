# StudyBuddy Sync

An Obsidian plugin that keeps a folder of notes and a StudyBuddy notebook the same, in both directions.

It sends the notes in the folder you choose to the StudyBuddy server named in your code, and to nowhere else.

- Build: `npm run build:obsidian` in the repository root. The plugin is written to `public/obsidian-plugin/`.
- Install: copy `main.js` and `manifest.json` to `<vault>/.obsidian/plugins/studybuddy-sync/`, restart Obsidian, and turn it on.
- `src/plan.ts` decides, `src/sync.ts` carries it out, `src/vault.ts` and `src/api.ts` are the two sides.
- After changing either of the first two, run many random histories: `SEEDS=1-3000 node --test tests/obsidianSync.test.ts`.
- **Try changes on a copy of a vault, never on your own notes.**
