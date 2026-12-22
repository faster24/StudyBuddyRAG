# Notebook part 3 (Page AI): build plan

Design: [`docs/superpowers/specs/2026-12-22-notebook-design.md`](../specs/2026-12-22-notebook-design.md), section 3 (approved 2026-12-22). Read it first; this plan does not repeat its reasoning. Covers **part 3 only**: no quiz or flashcard blocks, diagrams or import/export.

## Ground rules

- **Two repos.** B* tasks commit in `nerd-RAG-backend/`, F* tasks at the repo root. Continue on `feat/notebook` in both.
- **Test first** where there's behaviour. One commit per task, Conventional Commits.
- **Low-RAM machine: one heavy job at a time.** Never build or lint while a backend, test run or browser is up. Check `free -h` first; stop if less than 2 GB is available. Commit before each heavy step.
- **While working:** only the affected tests, `npm test`, `npx tsc -p tsconfig.app.json --noEmit`, and `npx eslint` on changed files.
- **Once per side, before its last commit:** full `pytest`, then `npm run lint`, then `npm run build`, one after another. Three tests in `tests/test_documents.py` already fail (outdated mocks); no others may.
- **No real AI calls in tests.** Fake `llm_client._call`, as `tests/test_usage_features.py` does. Real calls happen only in step V2, after asking the user.

Order: B1 → B2 → B3 → B4 → F1 → F2 → F3 → F4 → V1 → V2.

---

## Backend

### B1. The `notebook` AI task

A new task has to be added everywhere tasks are listed:

| Where | Change |
|---|---|
| `core/settings.py`, `.env.example` | `LLM_MODEL_NOTEBOOK`, `LIMIT_NOTEBOOK_PER_DAY=30` |
| `apps/chat/llm.py` `TASKS` | add `notebook`, so API mode won't start without its model and price |
| `apps/usage/service.py` | `TASKS`, `limit_for`, `_TASK_NOUNS` ("notebook AI requests") |
| `tests/test_llm_client.py`, `tests/test_usage_features.py` | their task lists |

Test: the 31st request in a day is 429, and it uses none of the chat allowance.

### B2. Conversation store — `apps/notebook/threads.py`

Collection `notebook_threads`, one record per conversation with its messages inside:

| Field | Notes |
|---|---|
| `id` | `thread_<16 hex>`, unique index |
| `user_id`, `workspace_id`, `page_id` | copied from the page; index on `(user_id, page_id, updated_at)` |
| `block_id` | the top-level block it's about; `null` for new writing |
| `about` | first 500 characters of that text, so the list still makes sense if the block is deleted |
| `action` | see B3 |
| `messages` | `{id, role, content, sources, suggestion, created_at}` |
| `created_at`, `updated_at` | |

`suggestion` is `null` for ordinary replies, otherwise `{block_ids, original, status}`, where status is `open`, `accepted` or `dismissed`. The new text is the message's `content`.

- **Limits:** 100 conversations per page and 100 messages each → 409, saying what to do.
- **Lookups** by owner, with the same 404 for foreign and missing. A page in Trash can't start or continue one.
- **Deleting:** permanently deleting a page deletes its conversations. Moving it to Trash doesn't. Workspace deletion removes them: add the collection to `_content_collections()` and `_delete_contents()`, and extend that test.
- Add `apps.notebook.threads.get_database` to `targets` in `conftest.py`.

### B3. Prompts and replies — `apps/notebook/ai.py`

| Action | Type | Searches documents |
|---|---|---|
| `rewrite`, `shorten`, `translate` | suggestion | no |
| `explain`, `example`, `quiz` | reply | yes |
| `write` (new writing, with optional favorites) | reply | yes |
| follow-up | reply, or a suggestion if asked for one | replies only |

**What goes where.** The system prompt holds only our fixed text: plain and neutral, no Elder Wei, and one line per action. Everything else goes in the existing nonce-tagged blocks:

- `preferences(...)`: workspace instructions
- one `context` block each for: the selected text, nearby text, and numbered sources. The system prompt identifies them by order, because a heading inside a block could be faked.
- `user`: a fixed sentence for the action, or what the student typed. The translation language goes here too, not in the system prompt.

**Rules by action**

- **Suggestions:** return only the new text as Markdown, in the text's own language and tone; keep formulas, links and code. If only part was selected, change only that part. Ask for **plain Markdown, not JSON**: LaTeX backslashes often break JSON.
- **Quiz me:** ask three questions at once without answers, then mark them all in the next reply. One at a time would use up four of the 30 requests.
- **Replies:** cite with `[S1]` labels.

**Sources**

- Use `retrieval_service.gather_sources` with `question_k=0`; make 0 skip that search. The design says documents only, so no exam question bank here.
- Search for the student's message plus the first 600 characters of the text it's about. "Explain this" alone finds nothing useful.
- Up to 5 favorites, read by ID for this user, 4,000 characters each, become extra numbered sources.
- After the reply, replace known labels with `[1]`, `[2]` in order of use and store those sources in that order. Remove labels we never issued.

**Order of work:** check the page and limits → build → `llm_client.complete(task="notebook")` → store both messages → `mark_counted`. Nothing is stored and no allowance is used if the AI fails. Use `llm_generation_timeout_seconds`, since new writing is longer than a chat reply.

Tests (`tests/test_notebook_ai.py`):

- page text, favorites, language and workspace instructions never appear in the system message
- rewrite, shorten and translate don't call retrieval; the others search only the page's workspace
- unknown labels are removed; known ones are numbered and match their sources
- a foreign favorite is 404, and no AI call is made
- a failed or empty reply stores nothing and leaves the allowance alone
- a follow-up includes earlier messages, up to `chat_history_limit`

### B4. Routes and the safety check

In `apps/notebook/ai_routes.py`, included in `manage.py` with `ensure_indexes()`; all use `verify_token`:

| Route | Body |
|---|---|
| `GET /notebook/pages/{id}/threads` | |
| `POST /notebook/pages/{id}/threads` | `action`, `selected`, `focus`, `nearby`, `block_ids`, `message`, `language`, `favorite_ids`, `tz` |
| `GET`, `DELETE /notebook/threads/{id}` | |
| `POST /notebook/threads/{id}/messages` | `message`, `favorite_ids`; for a suggestion also `suggest: true`, `selected`, `block_ids` |
| `PATCH /notebook/threads/{id}/messages/{message_id}` | `status`: `accepted` or `dismissed` |

Maximum characters: `selected` 8,000, `nearby` 4,000, `message` 4,000, `language` 40.

The browser sends the text because its latest typing may not be saved yet. It's the student's own text and nothing trusts it.

**`scripts/injection_canary.py` is broken today:** it imports `installed`, which no longer exists. This part gives the AI more untrusted text, so repair it for the current client and add a poisoned favorite and a poisoned selection.

---

## Frontend

### F1. Blocks to Markdown — `src/lib/blocksToMarkdown.ts`

The page's blocks must reach the AI as Markdown and come back as blocks. **Tried on 2026-12-22 with our real editor setup on 41 kinds of content: 32 can be rewritten and 9 are refused.** What survives: formatting, lists, tasks, tables, code, formulas and Burmese text.

- Give `inlineMath` and `blockMath` in `nodes.ts` a `renderMarkdown`.
- Change `\[` and `\]` back to `[` and `]`. Otherwise `[x]` returns as a formula, because chat-style `\[...\]` means math.
- **`canRewrite(blocks)`:** convert to Markdown and back, then compare block types, their settings (not IDs) and text. If anything differs, AI may explain the text but not change it. This refuses what would be damaged: source lines, merged table cells, and text that only looks like Markdown, such as a paragraph starting with `# `. Ignore spaces at the edges of text, or a paragraph ending in a space is refused.

Tests go in `tests/blocksToMarkdown.test.ts`: every kind above, both ways.

### F2. Service, types and applying changes

- Types, `src/services/notebookAiService.ts` and `src/hooks/use-page-threads.ts`. Every request sends `TIMEZONE` and fires `USAGE_UPDATED_EVENT`.
- Add `notebook` to `UsageTask` and to `UsageLeft` ("AI requests").
- `src/components/notebook/aiTarget.ts`:
  - **Target:** the whole top-level blocks the cursor or selection touches. A partial selection, or one list item, is sent as `focus`. One rule covers paragraphs, lists and tables.
  - **Nearby text:** up to 2,000 characters on each side.
- **`applySuggestion`:** find the blocks by ID. Refuse unless they're all there, still together, still pass `canRewrite`, and their Markdown equals `original`. Replace them in one undo step. The first new block keeps the first old block's ID, so its conversations stay attached.
- **Inserting:** take the placement half of `insertFavorite.ts` out as `insertBlocks(editor, blocks, sources, afterBlockId?)` and use it for both. Replies go below their block, or at the end of the page if it's gone.

Tests for `applySuggestion` run in plain Node on an editor state: unchanged, edited, deleted, reordered, and bold added since.

### F3. The AI panel — `src/components/notebook/AiPanel.tsx`

A lazy-loaded `Sheet`, like the favorites picker.

- **Conversation:** `Markdown.tsx` for text, numbered sources with `SourceLink`, a message box, the waiting state, and `UsageLeft`.
- **Suggestion:** old and new text one above the other, with **Accept**, **Dismiss** and **Discuss** (moves to the message box). If the text has changed: "This text has changed since", with **Suggest again**, which costs one request.
- **Reply:** **Insert below** and **Save as subpage**. Subpage is disabled at the fifth level. After saving, show a message with a link; don't leave the page.
- **List:** this page's conversations, newest first, with action and text. Shows "Block deleted" when it's gone. Can be deleted.
- Closing the panel while waiting is fine: the server finishes, and the answer is in the list.
- If the AI fails, keep what the student typed.

### F4. Ways in

- **Toolbar:** an **AI** menu with the six actions, "Ask about this" and "Conversations". The toolbar works by touch and keyboard, so no floating menu over selections.
- **Block menu:** the same actions as a submenu.
- **Slash menu:** "Write with AI", using a DOM event as Favorite does. The student types a request and can pick favorites; `FavoritesList` gets a multi-select mode.
- **Translate** asks for a language and remembers the last one in this browser.
- Actions that change text are disabled when `canRewrite` is false, with the reason shown. All actions are off on a read-only page, and on empty blocks except "Write with AI".

---

## V1. End-to-end check, with a fake AI

Use the part 2 approach: a throwaway database, one process for API and build, one headless browser flow at a time, and never `vite` or `vite preview`. Replace `llm_client._call` with fixed replies.

1. Rewrite a paragraph with bold, a link and a formula: old and new are shown, Accept replaces it, one undo restores it.
2. Ask for a rewrite, edit the block, then Accept: refused, and the edit is untouched. Suggest again works.
3. Rewrite one item of a list, and two paragraphs selected together.
4. A block with a source line: explain works, rewrite is disabled with a reason.
5. Explain: numbered citations, "Open" goes to the right passage. Insert below, then save as subpage.
6. Quiz me, answer, get marked. Reload and reopen it from the list. Delete the block: it's still listed.
7. Write from an empty line using two favorites.
8. A reply with an image and a `javascript:` link: no request goes out and no unsafe link appears, in the panel or the page.
9. Close the panel while waiting: the reply is in the list. Make the AI fail: the typed text stays and the allowance doesn't move.
10. At the daily limit: a clear message, and the page still edits and saves.
11. Phone width, keyboard only, and part 1 and 2 flows again.

## V2. A few real replies (ask the user first)

A fake AI can't show whether the prompts work. This uses the user's own Claude plan, about 12 requests: each action once, one follow-up, one suggestion on a Burmese paragraph, and the repaired safety check. Look for: no Elder Wei, only the new text in suggestions, formulas intact, and labels used properly.

## Going live

In API mode the backend **won't start** until `LLM_MODEL_NOTEBOOK` is set and has a price. Set it before deploying. Deploy the backend before the frontend.

## Known limits

- Replies appear all at once, as in chat, and can take up to a minute or more.
- If only a few words are selected, the AI is told to change just those, but it could touch more of the block. The old and new text show it before anything changes.
- One block over 8,000 characters is too long for AI. A very long list counts as one block.
- "Keep mine as a new page" after a conflict doesn't copy conversations.
- Every quiz answer and follow-up uses one of the 30 daily requests.
