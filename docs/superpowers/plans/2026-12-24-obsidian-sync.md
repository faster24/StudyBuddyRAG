# Obsidian sync: build plan

Design: [`2026-12-24-obsidian-sync-design.md`](../specs/2026-12-24-obsidian-sync-design.md) (approved 2026-12-24). Read it first; the reasoning isn't repeated here.

## Ground rules

- Branch `feat/obsidian` in both repos, from `feat/mail`. Nothing is pushed. Tests first, one commit per task.
- One heavy job at a time; check `free -h`, stop below 2 GB available.
- **The user's real vault is only ever read, by the P0 check.** Everything else runs on copies or made-up vaults.
- Note text never goes in a log or an error message.

Order: P0 → B1 → B2 → B3 → P1 → P2 → F1 → F2 → V.

## P0. Format: `src/lib/noteFormat.ts`

- `noteExtensions`: the notebook's blocks, plus Markdown forms for `quizBlock`, `flashcardsBlock` and `sourceNote` as a ```` ```studybuddy ```` block holding JSON.
- `splitProperties(text)` → `{ properties, body }`, exact text, so joining gives the original back.
- `noteToPage(text)` → `{ content, properties, lost }`; `lost` is the reason a round trip isn't exact, or null.
- `pageToNote(content, properties)`.
- `scripts/check-vault.ts`: read-only; prints counts and reasons. **Gate: stop if over 10% of the user's notes would be read-only.**

## B1. Linking: `apps/obsidian/`

- `obsidian_codes`: hash of the code, user, workspace, expiry (also checked in code). Taken once with `find_one_and_delete`.
- `obsidian_links`: `id, user_id, workspace_id, vault, folder, key_hash, tutor, created_at, last_sync, problems`. Unique `workspace_id`.
- `verify_device` reads `Authorization: Bearer obs_…` and returns the link. A blocked account's key stops working.

## B2. Sync API

- `obsidian_notes`: `link_id, page_id, path, hash, version, properties`. Unique `(link_id, page_id)` and `(link_id, path)`.
- State: every live or trashed page in the workspace with version, title, parent and its record. No content.
- Pushes name the page version they were compared with; 409 if it has moved on.
- `read_only_reason` on the page, refused in `save_content` unless the sync itself is saving.

## B3. Tutor index: `apps/obsidian/search.py`

## P1. `obsidian-plugin/src/plan.ts`, P2. the plugin, F1. card, F2. notebook

As in the design.
