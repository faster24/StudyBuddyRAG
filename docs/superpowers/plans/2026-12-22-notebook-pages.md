# Notebook part 1 (Pages): build plan

Design: [`docs/superpowers/specs/2026-12-22-notebook-design.md`](../specs/2026-12-22-notebook-design.md) (approved 2026-12-22). Read it first; this plan does not repeat its reasoning. Covers **part 1 only**: no favorites, AI, study blocks or import/export.

## Ground rules

- **Two repos.** B* tasks commit in `nerd-RAG-backend/`, F* tasks at the repo root. Branch both: `feat/notebook` off `feat/workspaces`.
- **Test first** where there's behaviour. One commit per task, Conventional Commits.
- **Before each commit:** backend `pytest`; frontend `npx tsc -p tsconfig.app.json --noEmit`, `npm run lint`, `npm run build`.
  - Run the `tsc` line separately: the root `tsconfig.json` has `files: []`, so the `tsc` inside `npm run build` checks nothing.
- **Low-RAM machine:** one heavy job at a time (build, lint, tests or servers). Check `free -h` first.

Order: B1 → B2 → B3 → F1 → F2 → F3 → F4 → F5 → V.

---

## Backend

### B1. Page store — `apps/notebook/service.py`

Collection `notebook_pages`:

| Field | Notes |
|---|---|
| `id` | `page_<16 hex>`, unique index |
| `user_id`, `workspace_id` | index together with `deleted_at` |
| `parent_id` | null = top level |
| `title` | up to 200 characters; empty allowed, shown as "Untitled" |
| `content` | Tiptap document **as a JSON string** |
| `text`, `preview` | plain text for search; its first 160 characters |
| `icon`, `cover`, `pinned` | emoji up to 16 characters; cover from a fixed `COVERS` tuple; bool |
| `version` | starts at 1, +1 per content save |
| `created_at`, `updated_at`, `deleted_at` | `deleted_at` null = not in Trash |

`content` is a string because MongoDB allows only 100 levels of nesting, which deeply nested lists can pass. The API still sends and receives an object.

Functions, raising `NotebookError(message, status_code)` in the style of `WorkspaceError`:

- `ensure_indexes()`
- `create(user_id, workspace_id, title, content, parent_id)`
- `get(user_id, page_id)`: works for trashed pages too, so the UI can offer Restore.
- `list_pages(user_id, workspace_id, q=None, trashed=False)`: never returns `content` or `text`. `q` is a case-insensitive match on title and text, passed through `re.escape`.
- `save_content(user_id, page_id, title, content, base_version)`: **one** `find_one_and_update` filtered on `id`, `user_id`, `version: base_version`, `deleted_at: None`, with `$inc version`. If nothing matches, look the page up to choose 404 (missing or trashed) or 409 (version moved on).
- `update_meta(...)`: icon, cover, pinned, parent. Doesn't touch `version`, so pinning in one tab can't conflict with typing in another.
- `trash`, `restore`, `delete_forever` (only from Trash, otherwise 409).

Rules:

- **Parents:** same user and workspace, not trashed. Load the workspace's `(id, parent_id)` pairs, at most 500, and check cycles and depth in Python. On a move, count the depth of the whole subtree.
- **Trash:** first point children at the page's own parent, then set `deleted_at`. A failure in between leaves nothing orphaned.
- **Restore:** old parent if it's still valid and depth fits, else top level.
- **Limits:** 500 pages including Trash → 409 "Empty your Trash or delete pages to add more." Over 200,000 characters of text, or 2 MB of JSON → 413.
- **Text extraction** walks the document with a loop, not recursion, and puts a newline between blocks. Reject content whose top node isn't `type: "doc"`.

Tests (`tests/test_notebook.py`; add `apps.notebook.service.get_database` to `targets` in `conftest.py`):

- a save with the current version works; a stale one gets 409 and changes nothing
- two concurrent saves from the same version: exactly one wins (`ThreadPoolExecutor`, as in `test_workspaces.py`)
- metadata changes don't change `version`
- moving under itself, under a descendant, or past 5 levels is refused
- trashing a parent moves its children up; restore works with the parent present and with it gone
- search finds body text, treats `.*` literally and skips Trash
- 60 nested lists save and load unchanged
- page 501 and oversized content are refused

### B2. Routes — `apps/notebook/routes.py`

Prefix `/api/v1/notebook/pages`; include the router and `ensure_indexes()` in `manage.py`.

| Route | Workspace from |
|---|---|
| `GET ""` (`q`, `trashed`) and `POST ""` | `current_workspace` |
| `GET /{id}` | the page (`verify_token`) |
| `PUT /{id}/content` `{title, content, base_version}` | the page |
| `PATCH /{id}` `{icon?, cover?, pinned?, parent_id?}` | the page |
| `DELETE /{id}` (to Trash), `POST /{id}/restore`, `DELETE /{id}/permanent` | the page |

- **Routes with an ID must not use `current_workspace`.** Switching workspace changes the header before the old page's last autosave is sent, so that save would get a 404 and be lost.
- `PATCH`: use `model_fields_set` to tell `parent_id: null` (move to top) from "not sent".
- Error `detail` is always a string, which the frontend's `getErrorMessage` expects.

Tests: another user gets 404 on every ID route; pages list only in their workspace; a content save succeeds while the header names a different workspace.

### B3. Workspace deletion

`apps/workspaces/service.py`: add `notebook_pages` to `_content_collections()` and `_delete_contents()`. Extend `test_delete_removes_everything_in_the_workspace_but_usage`.

---

## Frontend

### F1. Dependencies, types, service

Pin all Tiptap packages to exactly `3.35.3` (npm `--save-exact`):

- `@tiptap/core`, `pm`, `react`, `starter-kit`, `extensions`, `suggestion`
- `@tiptap/extension-list`, `extension-table`, `extension-unique-id`
- `@tiptap/extension-drag-handle`, `extension-drag-handle-react`
- needed only as the drag handle's peers: `@tiptap/extension-node-range`, `extension-collaboration`, `@tiptap/y-tiptap` (own version line, `^3.0.7`) and whatever Yjs peers npm reports
- `@floating-ui/dom` (`^1.6.13`)

Don't add `extension-mathematics` (KaTeX 0.19 is outside its range) and don't register Collaboration.

Then: page types in `src/types/type.ts`; `src/services/notebookService.ts` in the style of `planService.ts`, all calls `silent`; `NOTEBOOK_UPDATED_EVENT` in `src/lib/events.ts` so the tree refreshes.

### F2. Save engine — `src/lib/pageSaver.ts`

Plain TypeScript, no React and no `@/` imports, with the API, storage and timers passed in so it can be tested. States: `saved`, `dirty`, `saving`, `failed`, `conflict`.

- Save 1.5 s after the last change. **One request at a time**; changes made meanwhile are sent after it, using the version it returned.
- **Draft:** `{base_version, title, content, tab}` goes to `localStorage` 0.5 s after a change and on `pagehide`. Remove it only when the server has confirmed that exact content and the draft came from this tab. If storage is full, carry on, but show that the browser backup is off.
- **Network errors and 5xx:** `failed`, retry every 10 s and on `online`. **404 or 413:** `failed`, no retry, keep the draft, show the reason.
- **409:** fetch the page. If the server already has exactly what we sent (its reply was lost), take its version and continue. Otherwise `conflict`: stop saving and keep the draft.
- **Leaving the page:** send any unsaved change right away and record the promise per page ID. Loading a page waits for that promise, so returning quickly can't open an old version.
- **Loading with a draft:** same base version → restore the draft and save it. Different → `conflict`.

Tests: `tests/pageSaver.test.ts` using Node's built-in runner, no new dependency (Node 26 here runs TypeScript directly). Add `"test": "node --test tests/*.test.ts"` to `package.json`. Cover each rule above, especially: typing during a save, lost reply, real conflict, leaving mid-save.

### F3. Editor — `src/components/notebook/`

- `extensions.ts`: StarterKit, task list, table, placeholder, UniqueID for all block types, math. No image node.
- **Links:** http(s) only, `rel="noopener noreferrer"`, and no opening on click while editing.
- **Math:** inline and block nodes holding LaTeX in an attribute, drawn with `katex.render` (`throwOnError: false`, `trust: false`), edited in a small input.
- **Slash menu** with `@tiptap/suggestion`: headings, lists, tasks, quote, code, table, math, divider. Arrow keys, Enter and Escape work.
- **Block handle:** drag, plus a `DropdownMenu` with Move up, Move down, Duplicate, Turn into, Delete.
- **Unreadable content:** set `enableContentCheck: true`. In `onContentError`, make the editor read-only, never start the saver, and show an alert. Without this, Tiptap can drop what it doesn't recognise, and autosave would overwrite the original.
- Confirm that UniqueID adding missing IDs on load doesn't mark the page dirty.

### F4. Notebook pages

- `src/pages/Notebook.tsx` (`/notebook`): New page, search (300 ms delay), Pinned, Recent, and a Trash tab with Restore and Delete permanently (confirm).
- `src/pages/NotebookPage.tsx` (`/notebook/:pageId`), with the editor area keyed on the page ID:
  - tree beside the page on desktop, in a `Sheet` on phones
  - cover, emoji icon, title, save status (`aria-live="polite"`)
  - menu: Pin, Add subpage, Move to… (valid parents only), Move to Trash
- **Conflict:** an alert with "Load the newer version" and "Keep mine as a new page". The second creates "<title> (my copy)", removes the draft only once that succeeds, then opens it.
- **Page trashed:** show Restore. **Not in this workspace's tree** (for example after a switch): explain, with a link to the notebook home.
- `beforeunload` warning while there are unsaved changes.
- Lazy-load both routes in `App.tsx` with `withSuspense`. Add "Notebook" to the Study group in `src/lib/navigation.ts`.

### F5. Settings copy

`WorkspacesSettings.tsx`: add "notebook pages" to the permanent-delete warning.

---

## V. End-to-end check

1. Create a page with every block type, reload: identical, and still "Saved" without typing.
2. Open it in two tabs and edit both: the second gets the conflict choice. Try both options; nothing is lost.
3. Stop the backend and type: "Failed". Reload: warned. Restart the backend and reopen: the text is there and saves.
4. Type, then switch workspace within a second: the text was saved to the original workspace's page.
5. Type, go to the home page and straight back: latest text, no false conflict.
6. Put an unknown node type in a page's stored content: it opens read-only and the stored content doesn't change.
7. Build a 5-level tree: a 6th is refused. Trash a middle page: its children move up. Restore it.
8. Paste HTML with an image and a `javascript:` link: neither survives, and the network tab shows no image request.
9. At phone width: open the tree, edit, use the slash menu. By keyboard alone: insert, move and delete a block.
10. Build output: Tiptap isn't in the main bundle; other pages don't load it.
11. `pytest`, `npm test`, type check, lint and build all clean.

## Known limits

- Two tabs editing one page offline share one browser draft; the last to type wins that draft.
- A draft that never reached the server stays in that browser, readable by anyone using the same profile.
- Pages can be nested and moved from the menu, not by dragging in the tree.
