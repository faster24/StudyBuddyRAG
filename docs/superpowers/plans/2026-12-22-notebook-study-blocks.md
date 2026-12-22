# Notebook part 4 (Study blocks): build plan

Design: [`docs/superpowers/specs/2026-12-22-notebook-design.md`](../specs/2026-12-22-notebook-design.md), section 4 (approved 2026-12-22). Read it first; this plan does not repeat its reasoning. Covers **part 4 only**: no import or export.

## Ground rules

- **Two repos.** B* tasks commit in `nerd-RAG-backend/`, F* tasks at the repo root. Continue on `feat/notebook` in both.
- **Test first** where there's behaviour. One commit per task, Conventional Commits.
- **Low-RAM machine: one heavy job at a time.** Never build or lint while a backend, test run or browser is up. Check `free -h` first; stop if less than 2 GB is available. Commit before each heavy step.
- **While working:** only the affected tests, `npm test`, `npx tsc -p tsconfig.app.json --noEmit`, and `npx eslint` on changed files.
- **Once per side, before its last commit:** full `pytest`, then `npm run lint`, then `npm run build`, one after another. Three tests in `tests/test_documents.py` already fail (outdated mocks); no others may.
- **No real AI calls in tests.** Real calls happen only in V2, after asking the user.

Order: B1 → B2 → B3 → F1 → F2 → F3 → F4 → F5 → V1 → V2.

## Choices the design left open

| Question | Choice | Why |
|---|---|---|
| Does "Quiz me" become a quiz block? | It stays a conversation, and gains a **Make a quiz** button. "Make a quiz" is also its own menu item | A conversation uses the 30-a-day limit, a real quiz the 5-a-day one |
| Rating a card in the block | Know and Again appear **only when the card is due** | Rating early pushes the card's next review further away (`next_review` counts every "know") |
| "Make another version" | The AI gets the old questions and answers, and is told to ask different ones | Works from the IDs alone, so no copy of the page text is stored |
| Mermaid version | **13.0.0**, pinned exactly | See F5. 12.4.1 fetched a remote image named in a diagram, even in strict mode |

---

## Backend

### B1. Quizzes from page text

- `QuizGenerateRequest` gains `text` (optional, up to 8,000 characters). It goes in its own `context` block, before the sources; the system prompt says by position which block is the student's notes, and that the questions must cover them.
- With `text`, search documents for the topic plus the text's first 600 characters. The question bank is still searched, as for every quiz.
- `POST /quizzes/{id}/another` (`verify_token`, body `tz`): a new quiz with the same topic, subject, difficulty and count, in the old quiz's workspace. The old questions, answers and explanations go in as a `context` block. The old quiz isn't touched.
- Both use the `quizzes` limit and `record_manual`, as `/generate` does. Move that shared route code into one helper.

### B2. Flashcards from page text, and by ID

- `FlashcardGenerateRequest` gains the same `text`.
- `GET /flashcards/set?ids=a,b` (`verify_token`): the user's cards in the order asked, at most 12. Missing and foreign cards are left out alike, so IDs can't be probed.
- `POST /flashcards/another` (body `card_ids`, `tz`): as for quizzes, using the first card's subject, topic and workspace. 404 if none of the cards are found.

Tests for B1 and B2 (`tests/test_study_blocks.py`):

- page text and old questions are in context blocks, never in the system message
- without `text`, the messages are exactly what they are today
- another version: a new ID, the same settings, the old one unchanged, and one use of the limit
- someone else's quiz or cards: 404, no AI call, no allowance used
- cards come back in order, without the missing ones
- an AI failure stores nothing

### B3. Diagrams through page AI

- **`diagram`**, a reply: "Make a diagram of this." It returns one ` ```mermaid ` block and nothing else. The prompt allows flowchart, mindmap, sequence and timeline, asks for quoted labels in the text's language, and forbids LaTeX in labels (Mermaid shows it as raw `$$`; use H₂O and x²), links, images, styling and settings.
- **`fix`**, a suggestion: "Fix this diagram so it can be drawn." Same block back, corrected. The browser puts Mermaid's error in `nearby`.
- **Neither searches documents.** A diagram draws the text it's given. It matters for a second reason: `number_citations` would delete `[S1]` from a diagram, where `A[S1]` is an ordinary box. Skip it for this action, and don't strip numbers like `[1]` from its history.
- A follow-up ("make it simpler") must keep the diagram rule, as `quiz` keeps its own.
- `plain_text` includes a diagram's text, so search finds it. Quiz and card blocks add nothing.
- Add a poisoned page text for quizzes to `scripts/injection_canary.py`.

Tests: `A[S1]` and `A[1]` survive both the first reply and a follow-up; no search happens; a page with all three blocks saves, and search finds a word in its diagram.

---

## Frontend

### F1. Three blocks — `src/components/notebook/nodes.ts`

| Block | Stores |
|---|---|
| `quizBlock` | `quizId` |
| `flashcardsBlock` | `cardIds` |
| `diagram` | `code` |

- Add all three to `UniqueID` types in `extensions.ts` **and** in the tests' list. Without an ID, conversations and inserts can't find them.
- Values can come from pasted HTML: accept only strings, and at most 12 cards.
- **Diagram and Markdown:** a tokenizer turns a ` ```mermaid ` fence into a diagram and back. **Tried on 2026-12-22 with our real setup:** it survives the round trip (so AI may change it), works inside lists, and leaves other code blocks alone. This is also how AI replies and favorites become diagrams, with no extra code.
- **Quiz and card blocks have no Markdown**, and `canRewrite` already refuses them. In `aiTarget`, treat them as empty, so a selection of only a quiz isn't sent to AI as empty text.

Tests go in `tests/notebookAi.test.ts`.

### F2. The quiz block

- Move the questions, submit and results from `QuizTake.tsx` into `src/components/QuizPlayer.tsx`, used by the page and the block. My Quizzes must look and behave the same afterwards.
- **Closed:** title, number of questions, last and best score, **Start** or **Retake**. **Open:** the player, inside the page. After submitting, refresh the scores.
- **Another version** (asks first, since it uses one of 5 a day) shows progress in the block, then changes `quizId`. Undo brings the old quiz back.
- **404** → "This quiz is no longer available", with Remove block. **Any other failure** → Retry. A lost connection must never look like a deleted quiz.
- On a read-only page the quiz can be taken, but the block can't be changed.

### F3. The flashcards block

- One card at a time: question, **Show answer**, answer with explanation and sources, previous and next, "3 of 8".
- Know and Again when due; otherwise "Next review: 24 Dec". Rating uses the existing service, so Review's count refreshes.
- Move the answer section of `Review.tsx` into a shared `FlashcardAnswer.tsx` instead of copying it.
- Some cards missing: show the rest. All missing: as for a missing quiz. Another version: as for quizzes.

### F4. Making them

- **AI menu** (toolbar and block menu): **Make a quiz**, **Make flashcards**, **Make a diagram**.
- **Slash menu and Insert:** **Quiz** and **Flashcards** ask for a topic. **Diagram** inserts an empty one, open for typing.
- **`StudyPanel.tsx`**, lazy-loaded in a `Sheet`: what it's about, number of questions (3 to 20, default 5) and difficulty for quizzes, style for cards, and `UsageLeft`. The page title is the topic.
- **The request belongs to `PageEditor`, not the panel.** Closing the panel doesn't cancel it; the block goes in below the text when it's ready, or at the end of the page if that text is gone. One at a time, so a second press can't use a second quiz.
- **If the student has left the page:** the quiz or cards already exist, so show "Your quiz is ready in My Quizzes" (or "in Review") with a link. Say beforehand that the page has to stay open.
- **"Quiz me" conversations:** **Make a quiz** opens the same panel with that text.

### F5. Diagrams — `src/lib/diagram.ts`, `DiagramView.tsx`

**Tried on 2026-12-22 in headless Chrome, with 20 diagrams on both versions, 12 of them hostile:**

| | 12.4.1 | 13.0.0 |
|---|---|---|
| Remote image in a diagram | **fetched it** | not fetched |
| Scripts, `javascript:` links, injected styles | blocked | blocked |
| Downloaded for the first flowchart | not measured in the app | 189 KB, compressed (measured in our build) |
| Burmese labels | not looked at | fit their boxes |

- **Show the result as an image**, never as live SVG in the page: `<img src="data:image/svg+xml,…">`. An image can't run scripts, fetch anything or be clicked. This protects the finished drawing only: Mermaid itself still runs in the page, which is where 12.4.1 fetched the image. So V1 step 7 must watch the network, and be repeated at every Mermaid upgrade. Its size comes from the SVG's `viewBox`.
- **Settings:** `securityLevel: "strict"`, `htmlLabels: false`, `suppressErrorRendering: true`, `startOnLoad: false`. Put these, plus `themeCSS`, `themeVariables` and `fontFamily`, in `secure`, so a diagram can't change them.
- **Load only when a diagram is on screen**, with `import("mermaid")`. It must not be in the notebook's own chunk; check that in the build output.
- Follow light and dark mode. Draw again when it changes.
- **Edit:** a text box with the drawing below it, updated shortly after typing stops. Done and Escape both keep focus in the page, as `MathView` does.
- **Can't be drawn:** show the text and Mermaid's message, with **Edit** and **Fix with AI**. Fix opens the usual before/after suggestion. If Mermaid itself didn't load, offer Retry instead.
- **For screen readers:** the image's label is "Diagram", and the text is available under "Show text".
- **In the AI panel,** draw ` ```mermaid ` blocks too, so the student sees the diagram before inserting it.

Mermaid 13 parses in plain Node, so tests can check that our prompt's allowed kinds parse and that a broken one fails.

---

## V1. End-to-end check, with a fake AI

As in part 3: a throwaway database, one process for API and build, one headless flow at a time, never `vite` or `vite preview`.

1. Select two paragraphs, make a quiz, take it in the page, miss one. The score shows in the block and in My Quizzes, and the missed question is in Review. Reload: the block is still there.
2. Another version: the block shows the new quiz, the old one stays in My Quizzes, and one undo brings it back.
3. Delete the quiz in My Quizzes: the block says it's gone. Stop the server's answers: the block offers Retry instead.
4. Flashcards: go through them, rate a due card, and see no rating buttons on it afterwards. Review's count drops by one.
5. Close the panel while waiting: the block still appears. Leave the page while waiting: the message appears, and exactly one quiz exists.
6. AI diagram: drawn in the panel, inserted, edited, reloaded. Then a broken one: text, message, Fix with AI, Accept.
7. The hostile diagrams from F5, pasted into a page and returned by the AI: no outside request, nothing runs.
8. Delete a block: the quiz and cards still exist. Duplicate one, drag one, and put one inside a list.
9. At the quiz limit: a clear message, and the page still edits and saves.
10. Dark mode, phone width, keyboard only. My Quizzes, Review, and the flows of parts 1 to 3 again.

## V2. A few real replies (ask the user first)

About 9 requests on the user's own Claude plan: a quiz and cards from page notes, another version of each, a diagram in English and one in Burmese, a follow-up, a fix, and the new safety case. Look for: questions about the notes and not just the topic, new versions that don't repeat, and diagrams that draw the first time.

## Going live

No new settings. Deploy the backend before the frontend. A browser tab still running the old version opens a page with these blocks as read-only, and doesn't overwrite it.

## Known limits

- **Mermaid 13.0.0 is six days old.** Early bugs are likely. Pinning it and showing diagrams as images limit the harm; check for 13.0.x before release.
- Half-finished answers in a quiz block are lost on reload or when leaving the page, as in My Quizzes today. Moving the block may do the same.
- Search doesn't find quiz titles or card text, because the page stores only their IDs.
- A page with many quiz and card blocks makes one request for each.
- Another version is based on the old questions, so it doesn't know about notes changed since. Make a new quiz for that.
- Not included: inserting a quiz that already exists, and choosing how many cards (the AI makes about 8, as today).
