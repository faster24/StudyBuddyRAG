# Notebook part 2 (Favorites): build plan

Design: [`docs/superpowers/specs/2026-12-22-notebook-design.md`](../specs/2026-12-22-notebook-design.md), section 2 (approved 2026-12-22). Read it first; this plan does not repeat its reasoning. Covers **part 2 only**: chat answers and document passages. No quiz questions, flashcards, page AI or import/export.

## Ground rules

- **Two repos.** B* tasks commit in `nerd-RAG-backend/`, F* tasks at the repo root. Continue on `feat/notebook` in both.
- **Test first** where there's behaviour. One commit per task, Conventional Commits.
- **Low-RAM machine: one heavy job at a time.** Never build or lint while a backend, test run or browser is up. Check `free -h` first; stop if less than 2 GB is available. Commit before each heavy step.
- **While working:** only the affected tests (`venv/bin/python -m pytest tests/test_favorites.py`), `npm test`, `npx tsc -p tsconfig.app.json --noEmit`, and `npx eslint` on changed files.
- **Once per side, before its last commit:** full `pytest`, then `npm run lint`, then `npm run build`, one after another. Three tests in `tests/test_documents.py` already fail (outdated mocks); no others may.

Order: B1 → B2 → F1 → F2 → F3 → F4 → F5 → V.

---

## Backend

### B1. Favorites store — `apps/notebook/favorites.py`

Collection `notebook_favorites`:

| Field | Notes |
|---|---|
| `id` | `fav_<16 hex>`, unique index |
| `user_id`, `workspace_id` | see "Workspace" below |
| `kind` | `chat` or `passage` |
| `source_key` | `chat:<message id>` or `passage:<doc id>:<chunk index>`. Unique index on `(user_id, workspace_id, source_key)` |
| `question` | chat only: the student's message just before the answer |
| `text` | the full answer (Markdown) or the full passage (plain text) |
| `sources` | chat: the answer's stored sources, unchanged. Passage: one source with `doc_id`, `filename`, `page`, `chunk_index` |
| `created_at` | |

Functions, raising the existing `NotebookError`:

- `save_chat(user_id, message_id)`: find an **assistant** message with this ID and `user_id`, else 404. Its question is the latest `user` message in the same session with a smaller `_id`.
- `save_passage(user_id, doc_id, chunk_index)`: find the document by ID **and** `user_id`, else 404. Read the text from the chunk, never from the request.
- `list_favorites(user_id, workspace_id, q=None)`: newest first, with a 300-character `preview` instead of `text`. `q` is a case-insensitive, `re.escape`d match on question, text and source file names.
- `get(user_id, favorite_id)` with the full text; `delete(user_id, favorite_id)`.

Rules:

- **Workspace:** take it from the chat session or the document, not the `X-Workspace-Id` header. An answer about Biology belongs in Biology whatever the switcher says.
- **Saving twice** returns the existing favorite. Use one upsert with `$setOnInsert`; on `DuplicateKeyError` from a race, read and return the winner.
- **Limit:** 500 per workspace → 409. Saving one that already exists still works at the limit.
- **`available`** is worked out when reading, never stored: for each source with a `doc_id`, whether that document still exists **for this user**. One query per list, not one per favorite.

Tests (`tests/test_favorites.py`; add `apps.notebook.favorites.get_database` to `targets` in `conftest.py`):

- a chat favorite has the answer, the right question (not one from later or from another chat) and its sources
- it survives deleting the chat; a passage survives deleting its document, and then shows `available: false`
- a user message can't be saved; another user's message, document or favorite is 404
- a chunk index that doesn't exist is 404
- six concurrent saves of one item leave one record (`ThreadPoolExecutor`)
- the workspace comes from the source even when the header names another
- search finds text and file names, and treats `.*` literally

### B2. Routes and workspace deletion

In `apps/notebook/favorites_routes.py`, prefix `/api/v1/notebook/favorites`, included in `manage.py` with its `ensure_indexes()`:

| Route | Notes |
|---|---|
| `GET ""` (`q`) | `current_workspace` |
| `POST /chat` `{message_id}` | `verify_token`; 200 whether new or already saved |
| `POST /passage` `{doc_id, chunk_index}` | same |
| `GET /{id}`, `DELETE /{id}` | `verify_token` |

`apps/workspaces/service.py`: add `notebook_favorites` to `_content_collections()` and `_delete_contents()`, and extend `test_delete_removes_everything_in_the_workspace_but_usage`.

---

## Frontend

### F1. Service, types and shared pieces

- `Favorite` and `FavoriteSummary` types; `src/services/favoriteService.ts` in the style of `notebookService.ts`; `FAVORITES_UPDATED_EVENT`.
- `src/hooks/use-favorites.ts`: the workspace's favorites, plus a lookup from `source_key` to favorite ID for the save buttons.
- `SourceLink.tsx`: optional `available`. When it's `false`, show "source no longer available" in place of "Open". Existing callers don't change.
- Move `describeSource` out of `ChatAgent.tsx`, and `normalizeMathDelimiters` out of `Markdown.tsx`, into `src/lib/`. Both are needed below; don't copy them.

### F2. Save buttons

One `SaveFavoriteButton` (star icon, `aria-pressed`), used in two places:

- **`ChatAgent.tsx`:** beside Copy, on assistant answers.
- **`DocumentView.tsx`:** on each passage, always visible (no hover on phones).

Pressing it again removes the favorite without asking, since the original is right there. Errors show as a toast and the button returns to its real state.

Wording, so nobody is surprised by what stays:

- Clear chat confirmation: add "Answers you saved to Favorites are kept."
- Document delete confirmation: add "Passages you saved to Favorites are kept."
- Workspace delete warning: "notebook pages" becomes "notebook pages and favorites".

### F3. Markdown to blocks — `src/lib/markdownToBlocks.ts`

Add `@tiptap/markdown` at exactly `3.35.3`, and `marked` at the version it uses (`17.0.6`), because we import it directly.

**Tried on 2026-12-22 against 23 inputs.** Used as is, the converter gives content our editor rejects for bold text containing code, an answer that is only an image, and an empty answer. It also keeps `javascript:` links. These rules made all 23 valid:

1. Run `normalizeMathDelimiters` first, so `\(...\)` and `\[...\]` work as they do in chat.
2. Pass in our own `Marked` whose `html` and `tag` tokenizers return `undefined`. Raw HTML then stays visible text, as in `Markdown.tsx`.
3. Walk the result: drop `link` marks that aren't http(s), and when a text has a `code` mark, drop its other marks.
4. Wrap inline nodes at the top level in a paragraph. For nothing at all, return one empty paragraph.
5. Finally, check the result against the editor's schema. If it still fails, fall back to plain-text paragraphs, so inserting can never make a page unreadable.

Math nodes need `markdownTokenizer` and `parseMarkdown`:

- inline: `/^\$([^\s$](?:[^$\n]*[^\s$])?)\$(?!\d)/`, so "$5 and $10" stays text
- block: `/^\$\$\s*([\s\S]+?)\s*\$\$(?:\n|$)/`

To test this in Node, move the plain node definitions out of `extensions.ts` into `nodes.ts` (no React, no `@/` imports, relative imports with `.ts`). `extensions.ts` adds the views with `.extend({ addNodeView })`.

Tests (`tests/markdownToBlocks.test.ts`), each checked against the schema: headings, nested and loose lists, tasks, tables with math, code blocks, both math styles, prices, bold with code, code inside a link, image only, image in text, `javascript:` link, raw HTML with `onerror`, empty, and the plain-text fallback.

### F4. Source line — a new `sourceNote` block

A normal link can't be used: the editor allows only http(s) links, and these point inside the app.

- Block atom with one attribute, `sources`: a list of `{label, doc_id, page, chunk_index}`, without repeats. Its view reuses `SourceLink`. No sources → "Saved chat answer".
- Add it to `UniqueID`'s types, and to the backend's `plain_text` so searching a file name finds the page. Add a case to the existing `plain_text` test.
- The page doesn't track whether the document still exists. "Open" on a deleted one shows the viewer's existing "isn't available" message.
- **One-way step:** an older version of the app opens pages containing this block read-only. That's part 1's protection working, but it means rolling back leaves those pages uneditable until the new version returns.

### F5. Favorites tab and Insert favorite

**`FavoritesList`**, lazy-loaded, used in both places: search (300 ms delay), kind, question, preview, sources, and the full text on demand. Chat answers render with `Markdown.tsx`; passages as plain text.

- **Tab** in `Notebook.tsx`, between Pages and Trash. Delete asks first, because the original may be gone. The empty state says where the star buttons are.
- **Insert:** "Favorite" in `insertItems`, so it's in both the slash menu and the Insert button. It opens the list in a `Sheet` with an Insert button per item.
  - `insertItems` only knows editor commands. Let the item fire a DOM event from the editor that `PageEditor` listens for, instead of passing React state into the extensions.
  - Insert **after the current top-level block**, or replace it if it's an empty paragraph. Never inside a list, quote or table, where a table or source line wouldn't be valid.
  - Passage: a quote block, then the source line. Chat answer: converted blocks, then the source line.
  - One undo step removes the whole insert. Afterwards the cursor is below it.

---

## V. End-to-end check

Use the part 1 approach: a throwaway database, one process serving both API and build, and **one headless browser flow at a time**. Insert chat messages, documents and chunks straight into the test database, so no AI call is made. Never start `vite` or `vite preview` for this: they open the user's Chrome.

1. Star a chat answer, clear the chat: it's still in Favorites with its question and sources.
2. Star a passage, delete the document: the text stays and says "source no longer available".
3. Star twice, reload, unstar: one record, then none, and the button is right each time.
4. Insert an answer with a heading, table, formula, bold code and an image: it looks right, saves, and reloads unchanged and editable. No image request in the network log.
5. Insert while the cursor is in a list item, and again in a table cell: it lands below, and the list or table is untouched. One undo removes it.
6. Delete a favorite that was inserted: the page doesn't change.
7. Click a source line's "Open": the right passage opens in the Knowledge Base.
8. Switch workspace: its own favorites only.
9. At phone width: star, open the tab, insert. By keyboard alone: slash menu → Favorite → search → Insert.
10. Pages from part 1 open without being marked unsaved.

## Known limits

- Inserted chat answers keep Elder Wei's wording. They're copies of what chat said; the plain voice applies to page AI (part 3).
- Chat sources keep only the roughly 200-character snippet that chat stored. Save the passage itself to keep all of it.
- If a document moves to another workspace, its existing favorites stay where they were saved. Starring the same passage again saves it in the new workspace too.
- Re-running `scripts/rechunk_documents.py` can make "Open" land on a nearby passage. The saved text doesn't change.
