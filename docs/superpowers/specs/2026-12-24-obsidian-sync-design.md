# Obsidian: two-way sync with the Notebook

Date: 2026-12-24 · Status: built · Builds on the Notebook (`2026-12-22-notebook-design.md`) and the Integrations page (`2026-12-24-mail-integration-design.md`)

## Context

Students who take notes in Obsidian would have to copy them into StudyBuddy by hand, and keep both copies up to date. This links an Obsidian folder to a workspace's Notebook, so a note can be edited on either side. If the student wants, the tutor can use those notes too.

(That purpose is our reading of the request, not something the user stated.)

## Decided with the user, 2026-12-24

| Topic | Choice |
|---|---|
| Purpose | Full two-way sync |
| Tutor | Can use synced notes when the student turns it on. They don't count toward the 50-document limit |
| Approach | A StudyBuddy plugin for Obsidian |

### Approaches considered
- **A. Obsidian plugin (picked).** Works with any browser and syncs while Obsidian is open. Adds a third small codebase, installed by hand until Obsidian lists it.
- **B. Browser opens the folder (rejected).** Nothing to install, but Chrome and Edge only. The user is on Firefox.
- **C. Through GitHub or Google Drive (rejected).** Syncs with both apps closed, but students must already keep their vault there.

**Non-goals:** images and attachments, Canvas and Kanban boards, merging two edits of one note line by line, syncing while Obsidian is closed, listing in Obsidian's plugin directory (later).

**It has failed if:** a note is lost or silently overwritten, saving in StudyBuddy damages a note's formatting, or a folder that has moved or isn't loaded empties the Notebook.

## How it works (our calls, unless listed above)

### Connecting
- The Integrations page gets an Obsidian card. The student picks a workspace and gets a one-time code, valid for 10 minutes, which includes the server's address.
- In the plugin they paste the code and choose a folder (or the whole vault). It first shows what will happen, such as "62 notes to StudyBuddy, 4 pages to Obsidian, 3 read-only", and starts only when they agree.
- The code is swapped for a device key. The server stores only its hash, and it works only for this link's sync, never as a login. The card shows the workspace, last sync, notes with problems, the tutor switch and Disconnect.
- One folder and one workspace per link. A workspace can have one link; a student can have several.
- Disconnecting leaves all notes and pages where they are, and removes the key, sync records and tutor index.

### What matches what
| Obsidian | Notebook |
|---|---|
| `Biology.md` | page "Biology" |
| folder `Biology/` | the same page's subpages |
| folder without a note | an empty page; writing in it creates the note |
| moved or renamed | moved or renamed on the other side |

- The Notebook's limits stay: 5 levels, 500 pages, 200,000 characters. Notes past them aren't synced and are listed with the reason.
- Titles with characters a file can't have get a safe file name; the title stays as written. Two pages with one title get "Name" and "Name 2".
- Hidden folders (`.obsidian`, `.trash`) and other file types are ignored.

### Never losing a note
- For each note the server remembers what both sides looked like at the last sync: file hash, path and page version. Each computer also remembers what it last saw itself; the server's record is the fallback. Without that, a second computer with old copies would look like the student had edited them, and old text would replace new.

| Since last sync | Result |
|---|---|
| Changed on one side | Copied to the other |
| Changed on both | Obsidian's version keeps the name. StudyBuddy's is kept as "Note (StudyBuddy copy)" on both sides |
| Deleted on one side, unchanged on the other | To StudyBuddy's Trash, or to Obsidian's trash |
| Deleted on one side, changed on the other | The changed version stays |

- **Mass-delete guard:** if more than 10 notes and over a quarter of the link disappear at once, or the folder is missing, sync stops and asks first.
- Each write checks again that the target hasn't changed since it was compared. Pages use the existing `save_content` version check; files use Obsidian's `vault.process`.
- A page open in StudyBuddy while its note changes shows the existing "changed somewhere else" choice at its next save.

### Formatting
- The plugin converts with the Notebook's own code: `src/components/notebook/nodes.ts`, `src/lib/markdownToBlocks.ts` and `blocksToMarkdown.ts`. They have no React and no `@/` imports, so they can be bundled. The server needs no converter.
- Properties at the top of a note are kept aside and written back unchanged.
- **Round-trip check:** each note is converted to blocks and back, then compared with the original, ignoring harmless differences such as `*` or `-` for bullets. If anything would be lost, the page is **read-only in StudyBuddy**, with the reason and "Edit this in Obsidian". It still updates from Obsidian and the tutor can still use it. Embeds, callouts and footnotes are likely cases.
- A note is rewritten only when its page was edited in StudyBuddy, so syncing alone never reformats a file.
- Quizzes, flashcards and source lines have no Markdown form. Only the plugin gives them one, a small `studybuddy` code block, so page AI behaves as before. Obsidian shows it as a card with a link to StudyBuddy.

### Tutor switch (off at first)
- On: page text is split and embedded into the same search collection as documents, with the page's id, user and workspace, so existing search and workspace deletion cover it. Pages aren't added to the document list.
- `get_filenames` also looks up page titles, and `SourceLink` opens `/notebook/:pageId` for a page source.
- Changed pages are indexed at the end of a sync, 20 at a time. Trashing a page or turning the switch off removes them.
- Exam plans still use documents only.

### When it syncs
A few seconds after a note is saved, when Obsidian opens, every minute while it's open, and on "Sync now". The status bar shows Synced, Syncing, or a problem to open.

### Privacy
Before starting, the plugin says that notes in the chosen folder are copied to StudyBuddy, and go to its AI service if the tutor switch is on. The student can exclude subfolders. Note text never goes in logs.

## Changed while building

- **Links after a rename.** If Obsidian's "Automatically update internal links" is off (its default), a rename from StudyBuddy doesn't update links to the note, and says so. Obsidian would otherwise ask first and hold up every rename until answered.
- **A folder's note deleted, its folder kept:** the page stays for its subpages, and its text goes to Trash as a page of its own.
- **Moved on both sides:** Obsidian's place wins.
- Folders to leave out are chosen when connecting and can't be changed while connected.
- The build puts the plugin in `public/obsidian-plugin/`, and the Obsidian card installs it: in Chrome and Edge the student picks the vault and the files are put in place, elsewhere they extract a zip.
- **Open in Obsidian** passes the code to the plugin through an `obsidian://` link. The link only fills in the form, because any website can open one. The student still connects and confirms.
- The mass-delete guard also asks when every note of a small link disappears.

## Build order

Branch `feat/obsidian` from `feat/mail` in both repos. Tests first, one commit per task, one heavy job at a time (check `free -h`, stop below 2 GB), nothing pushed. The detailed task plan goes to `docs/superpowers/plans/` before any code.

1. **Docs.** Save this as `docs/superpowers/specs/2026-12-24-obsidian-sync-design.md`.
2. **P0. Round-trip check first,** the riskiest part: `src/lib/noteFormat.ts` (properties, `studybuddy` blocks, comparison) with tests. Then a local script runs it over the user's own vault, **reads only, prints only counts and reasons, and sends nothing anywhere**. If over 10% of the 62 notes would be read-only, stop and discuss before building the rest.
3. **B1. Linking:** `apps/obsidian/{service,routes}.py`: codes, device keys, links. A separate `verify_device` dependency, not `verify_token`. Add indexes and router in `manage.py`, targets in `tests/conftest.py`, and link removal in `_delete_contents`.
4. **B2. Sync API:** `GET /obsidian/sync` (state of every note), `GET/PUT /obsidian/notes`, move, delete, confirm. Built on `apps/notebook/service.py` (`create`, `save_content`, `update_meta`, `trash`, `restore`). Pages gain `read_only_reason`, which `save_content` refuses for browser saves.
5. **B3. Tutor index:** `apps/obsidian/search.py`, reusing `index_pages` from `apps/documents/routes.py`; `get_filenames`.
6. **P1. Sync decisions:** `obsidian-plugin/src/plan.ts`, a plain function from (files, pages, last sync) to a list of actions, with no Obsidian or network code. Every row of the tables above is a test.
7. **P2. The plugin:** `obsidian-plugin/` with manifest, settings, first-sync preview, status bar and `studybuddy` cards. Bundled by the `esbuild` already installed with Vite; `obsidian` is a new dev dependency, types only. Network calls use Obsidian's `requestUrl`, so no CORS change is needed.
8. **F1. Obsidian card** in `src/pages/Integrations.tsx`, plus `obsidianService.ts`.
9. **F2. Notebook:** read-only notice in `NotebookPage.tsx` with editing and AI changes off, a small Obsidian mark in the page tree, page links in `SourceLink`.

## Verification

- **Plugin and format tests** (`node --test`): every row of both tables, the mass-delete guard, moves while Obsidian was closed, names differing only in capitals, two computers syncing in turn, and properties, tables, code, maths and unusual Markdown surviving a round trip.
- **Random edits test:** hundreds of random edit, move and delete sequences on both sides. No text ever disappears without being in a trash, and a second sync always has nothing to do.
- **Backend tests:** codes work once and expire; a device key can't reach any other route or another student's notes; the version check holds; switching the tutor off removes every indexed piece; deleting a workspace removes its link.
- **In real Obsidian, on a copy of the vault in a new folder, never the original:** connect, first sync, edit each side, edit both, rename, delete, move the folder away, disconnect. Then compare every untouched file with the original byte for byte.
- **Tutor:** switch on, ask about a synced note, open the citation.
- Then the full `pytest` (only the 3 old `test_documents.py` failures allowed), `npm test`, `npm run lint` and `npm run build`.

## Known limits

- Nothing syncs while Obsidian is closed. The tutor also sees StudyBuddy edits only after the next sync.
- Images aren't synced. A note with images stays readable but read-only in StudyBuddy.
- When a note changes in Obsidian, page AI conversations attached to its paragraphs stay in the list but lose their place on the page.
- `[[Links]]` show as plain text in StudyBuddy.
- Phones aren't ruled out, but this version is tested on desktop only.
- Until Obsidian lists the plugin, students install it from the Obsidian card, and extract a zip by hand in Firefox and Safari. Listing needs a public repository and Obsidian's review.
- If a student also uses another sync service, such as Obsidian Sync, both may act on the same file. The checks above still apply.
