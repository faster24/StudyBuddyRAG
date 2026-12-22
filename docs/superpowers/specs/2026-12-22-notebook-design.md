# Notebook: pages, favorites, page AI, study blocks, import/export

Date: 2026-12-22 · Status: approved in conversation · Builds on workspaces (`feat/workspaces`) and the study loop (`2026-12-22-study-loop-design.md`).

Reference: [DeepTutor's Learning notebook](https://deeptutor.info/docs/learning-workspace/notebook/). It describes behaviour only (no schema, API or limits), so those are ours.

Built in order, one part at a time, each usable alone: **1 Pages → 2 Favorites → 3 Page AI → 4 Study blocks → 5 Files**.

## Why

StudyBuddy answers questions and tests students, but gives them nowhere to write. Good chat answers are lost when a chat is cleared. The notebook is the student's own writing, next to the material and tools they already use.

Knowledge Base = source material. Notebook = the student's own work. The chat tutor doesn't search notebook pages.

## Current state (found in code)

- Everything belongs to a workspace. `current_workspace` resolves it from `X-Workspace-Id`; `apps/workspaces/service.py` lists each collection it adopts and deletes.
- Every AI call goes through `llm_client`, which checks limits, pause and spend cap, then records cost. Replies are not streamed.
- `Markdown.tsx` never loads images and shows the real host of links, because AI output can carry injected URLs.
- No uploaded files are stored. PDF text comes from PyPDF2. Word isn't supported.
- Chat sources keep a snippet of about 200 characters, not the full passage.
- The frontend has KaTeX 0.19, no editor and no test runner.

## Approaches considered

| Decision | Picked | Rejected |
|---|---|---|
| Editor | **Tiptap 3** (MIT) | BlockNote: blocks and IDs built in, but AI and Word add-ons are GPL or paid, and it is pre-1.0. Markdown textarea: no real blocks |
| Saving | **Autosave with a version check** | Last write wins loses work; manual save gets forgotten; real-time merge needs a websocket server |
| Deleting | **Trash with restore** | Permanent delete: handwriting can't be regenerated |
| Favorites | **Full copies** | Links die when a chat is cleared or a document deleted |
| Study blocks | **Pointers to real quizzes and cards** | Copies in the page would skip attempts, scores and Review |
| Diagrams | **Mermaid** | AI-written SVG: hard to make safe, not editable |
| Covers | **Emoji icon + preset covers** | Image uploads: wait for hosting storage |

## 1. Pages

- "Notebook" in the Study group, at `/notebook`. Its home shows pinned and recent pages, search and Trash. A page opens at `/notebook/:pageId`.
- **Editor:** headings, lists, task lists, quotes, code, tables, links, dividers and math. A slash menu inserts blocks; a block handle drags, and its menu also moves up/down, duplicates, changes type and deletes, so nothing needs dragging. No image block.
- **Block IDs:** every top-level and list-item block has a stable ID from day one. Part 3 depends on them.
- **Tree:** a page can have a parent, up to 5 levels. A page can't move under itself or its own subpages.
- **Search** matches titles and page text, including subpages.
- **Saving:** autosave shortly after typing stops, showing Saving, Saved or Failed. Each save names the version it started from.
  - If the page changed elsewhere, the save is refused and the student picks: load the newer version, or keep theirs as a new page.
  - Unsaved work is kept in the browser until the server confirms it.
- **Trash:** deleting moves subpages up one level and the page to Trash. Restore returns it to its old parent if that still exists and the depth fits, otherwise to the top level. Subpages that moved up stay put. Permanent deletion happens only from Trash. No automatic purge.
- **Limits:** 500 pages per workspace including Trash, and 200,000 characters per page.
- **Phones:** reading and editing work; the tree opens as a sheet.

**Must never happen:** a page the editor can't fully read being shown as empty and then autosaved over the original. Such a page opens read-only with an explanation.

## 2. Favorites

- A Favorites tab inside the notebook, not a separate sidebar item.
- **Save from:** a chat answer (with its question and sources), or a passage in the Knowledge Base viewer (with file name and page).
- The browser sends only the message or passage identity. The server copies the text, so a favorite can't be forged.
- Saving the same item twice doesn't duplicate it.
- If the source document is gone, "Open" becomes "source no longer available".
- **Insert favorite** (slash menu): search, preview, insert. The page gets a copy with a source line and doesn't change if the favorite is deleted.
- Chat answers are Markdown, so this part adds Markdown-to-blocks conversion. Part 5 reuses it.

## 3. Page AI

- **Actions** on a selection or focused block: Explain this, Rewrite, Make shorter, Give an example, Translate, Quiz me on this. An empty line can start new writing.
- **Voice:** plain and neutral everywhere. Elder Wei stays in chat. Text meant for the page follows the student's own tone and language. Workspace instructions still apply.
- **What it reads:**

| Action | Given |
|---|---|
| Rewrite, Make shorter, Translate | Selection and nearby text only |
| Explain, Example, Quiz me, new writing, conversations | Also searches the workspace's documents, with file and page citations |
| Synthesis | Also the favorites the student picked, cited |

- **Conversations** are saved against the page and block, and can be reopened from a list. If the block is deleted, the conversation stays in the list with the text it was about.
- **Suggestions** show old and new text, to accept, dismiss or discuss. Each remembers the original block text; if that has changed, accepting is refused and a fresh one is offered. AI never edits the page by itself.
- A reply can be inserted below the block or saved as a subpage.
- "Quiz me" asks questions in the conversation here; part 4 turns it into a quiz block.
- **Limit:** a new `notebook` task, 30 a day (`LIMIT_NOTEBOOK_PER_DAY`), with its own `LLM_MODEL_NOTEBOOK`.
- Page text, selections and favorites are untrusted: they go in the existing nonce-tagged blocks, never in the system prompt.

**Deploy note:** in API mode the backend refuses to start until `LLM_MODEL_NOTEBOOK` is set and priced.

## 4. Study blocks

- Quiz and flashcard blocks store only IDs. The items are ordinary quizzes and cards, so they show in My Quizzes and Review and use the existing quiz and flashcard limits.
- "Make another version" creates a new quiz or set and repoints the block. The old one stays where it was.
- Deleted item: the block says it's no longer available. Removing a block never deletes the quiz or cards.
- Cards have no set ID, so a flashcard block stores its card IDs and needs an endpoint to fetch cards by ID.
- **Diagrams:** Mermaid text stored in the page, editable, loaded only when needed and run in strict mode. Invalid diagrams show their text and a retry. Uses the notebook limit.

## 5. Files

- **Import** Word, Markdown or PDF into one new page. The original isn't kept or added to the Knowledge Base. Uses the 20 MB cap and the daily upload count, but not the 50-document cap.
- Scanned PDFs get a clear "no readable text" message. Images in Word files become `[image]`.
- Word files are zip archives: check the unpacked size before reading them.
- **Export** Markdown or Word. Text and source links are kept; quizzes, cards and diagrams become static text.

## Across all parts

- Lookups are always by owner. Someone else's page and a missing one give the same 404.
- Deleting a workspace deletes its pages, favorites and page conversations. The delete warning in Settings says so.
- The editor loads only on notebook pages.

## Non-goals

Sharing, real-time editing, image uploads, page version history, moving pages between workspaces, tutor search over pages, tags, automatic Trash purge.

## Risks

- **Tiptap assembly.** Slash menu, block menu and math are ours to build. Its math extension supports KaTeX up to 0.18 and we use 0.19, so math is our own small node.
- **Drag handle.** The official one requires Tiptap's collaboration and Yjs packages, though we don't use them.
- **Version drift.** Tiptap packages must all be the same version, so they are pinned exactly.

## Left to the builder

Field names, exact copy, menu layout, cover and emoji choices, and prompts, within the rules above.
