# Study loop: spaced repetition, exam study plan, source citations

Date: 2026-12-22 · Status: approved in conversation · Builds on the beta foundation (`2026-12-21-beta-foundation-design.md`).

Projects 2–4 of the SaaS path. Built in order, one at a time: spaced repetition → exam study plan → source citations.

## Why

Today StudyBuddy is a set of tools a student opens when they remember to. These three give a reason to come back every day (cards due today), a goal to work toward (an exam date), and trust in the answers (where each one came from).

## Current state (found in code)

- `POST /flashcards/{id}/review` records Know/Again and a count, but schedules nothing. The reverted frontend has no review screen.
- Quiz attempts store each answer, so missed questions are known.
- Flashcards and quiz questions already store citations (`chunk_id`, `doc_id`, `quote`); chat shows only the file name.
- PDF text is joined across pages before chunking: no page numbers anywhere. Original files are not stored after processing.

## Approaches considered

- Rating scale: **two buttons (Know/Again), picked**, because the endpoint and its callers already use them; SM-2 with four grades rejected as more than a beta needs.
- Plan pacing: **spread each document's chunks evenly to 2 days before the exam, with one "Make today's cards" generation per day, picked**; AI-extracted topic lists rejected (extra AI cost per plan and harder to keep in step with the documents).
- "Open source": **open the stored text in the Knowledge Base at the cited passage, picked**, because originals aren't stored; storing files deferred to the hosting project.

## 1. Spaced repetition

- Each card has a step and a due day (the student's local day, same rule as daily limits). Know: due in 1, 3, 7, 16, then 35 days by step. Again: back to step 0, due tomorrow. New cards are due the day they're made. Cards made before this change count as due.
- Every missed quiz question becomes a review card (question with its options, correct answer, explanation, same citations). Retaking a quiz doesn't duplicate it; missing it again puts it back to due today.
- A Review page shows today's due cards one at a time: reveal, then Know or Again. The dashboard shows "N due today" linking there; the sidebar has a Review item.
- No AI: reviewing never uses daily limits.

## 2. Exam study plan

- A student adds an exam: name, date, documents. Several exams allowed.
- The plan spreads each document's chunks evenly over the days until 2 days before the exam. Each day: due cards plus a "Make today's cards" button that generates a flashcard set from that day's share (uses one daily flashcard set).
- Review intervals for an exam's cards are capped so every card comes up at least once before the exam.
- Missed days: the remaining share is spread over the days left.

## 3. Source citations

- PDFs are extracted per page and each chunk stores its page. Only new uploads get pages; older documents show "re-upload for page numbers".
- Chat, flashcard and quiz sources read "*file.pdf*, p. 14".
- "Open" goes to the document in the Knowledge Base, scrolled to and highlighting the cited chunk.

## Non-goals

Four-grade scheduling, streaks or gamification changes (`apps/progress` stays untouched), storing original files, opening the original PDF, re-processing old documents.

## Left to the builder

Field and collection names, endpoint shapes, exact copy, where counts sit in the UI, tests for scheduling math, quiz-to-card conversion, pacing and citation lookup.
