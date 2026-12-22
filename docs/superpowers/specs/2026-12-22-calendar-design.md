# Calendar: events, study layers and reminders

Date: 2026-12-22 · Status: approved · Builds on workspaces, the study loop and the notebook (`2026-12-22-notebook-design.md`).

## Context

StudyBuddy knows when exams are, which cards are due and what was studied, but shows them on separate pages, and there's nowhere to put classes or study blocks. This adds one calendar for both, modelled on [DeepTutor's](https://deeptutor.info/docs/learning-workspace/calendar/). That page describes behaviour only, so the data and limits below are ours.

## Decisions (made with the user, 2026-12-22)

| Topic | Choice |
|---|---|
| Scope | Own events + study layers. No task board, no scheduled AI chats |
| Reminders | Only while StudyBuddy is open in a tab; missed ones shown on return |
| Repeats | Daily, weekly (chosen days), monthly; every N; ends never, on a date or after N times. Change this one, this and following, or all |
| Ownership | Events belong to the account; layers show the current workspace |
| Grouping | The student's own calendars with colours |
| AI | None in this version |
| Screen | FullCalendar 6, MIT: Month, Week, Day, Agenda |
| Layers | Exams, due reviews, past study |
| Import/export | None now; repeats are stored as standard RRULEs so it can be added |
| Links | One optional notebook page per event |

## How it works

**Storage** (new `nerd-RAG-backend/apps/calendar/`)

- `calendars`: `id, user_id, name, color`. Classes, Personal and Study are created on first use. Up to 10; the last one can't be deleted.
- `calendar_events`: `id, user_id, calendar_id, title, location, notes, page_id, all_day, start, end, timezone, rrule, skipped_days, series_id, series_day, reminders, version`. Up to 1,000 per account.
- **Times** are saved as the local clock time plus its time zone, so a 9:00 class stays at 9:00 when the clocks change. All-day events are plain dates. The first and last day it can appear on are stored too, for fast range lookups.
- **Neither collection has a `workspace_id`**, and neither goes in `_content_collections()` or `_delete_contents()`: deleting a workspace must not delete events.

**Repeats**

- The browser sends plain fields (`freq, interval, weekdays, until, count`). The server checks them and builds the RRULE; it never accepts a raw rule.
- The server expands repeats with `dateutil` (installed already, but add it to `requirements.txt`), for at most 62 days per request. Old endless series jump ahead to the window instead of counting from their first day.
- These rules give at most one event a day, so a skipped or changed occurrence is identified by its **day**. Changing the time of a series then can't bring skipped ones back.

| Change | What happens |
|---|---|
| This one | Its day is skipped in the series, and a separate event linked to the series is saved |
| This and following | The series ends the day before; a new one starts here. Later skipped days, single changes and any remaining count move to it. On the first occurrence, this means all |
| All | The series is updated; single changes stay as they are |
| Delete | The same three choices. "All" also deletes the single changes |

- Moving an occurrence to another weekday, when the series repeats on several, offers "This one" only.
- The 31st is skipped in shorter months, and the form says so.
- Each save names the `version` it started from. If the event changed in another tab: 409, and the student is asked to reload.

**Layers** (`current_workspace`, read-only, no AI, nothing stored)

| Layer | From | Opens |
|---|---|---|
| Exams | `exam_plans.exam_date` | `/plans` |
| Due reviews | `flashcards.due_day`, counted per day. Overdue cards and cards with no day count under today | `/review` |
| Past study | `quiz_attempts` joined to the workspace's quizzes, and `review` records in `xp_events` joined to its cards | the quiz; reviews don't open anything |

Days follow the time zone stored for the student (`usage.user_timezone`), as daily limits do.

**Reminders**

- Up to 3 per event: at the start, 5, 10 or 30 minutes, 1 hour or 1 day before. For all-day events: 9:00 that day or the day before.
- `use-event-reminders.ts` runs in `MainLayout`, outside the part that reloads on a workspace switch. Every 5 minutes, and when the tab becomes visible again, it asks what's coming and sets timers.
- It shows an in-app message, plus a desktop notification if allowed. Permission is asked only when the student first adds a reminder, never on page load.
- Several open tabs must not repeat one: each reminder is claimed in `localStorage`, under a Web Lock.
- On return, reminders missed in the last 24 hours appear as one message. The form says: "Reminders only appear while StudyBuddy is open."

## Build order

New branch `feat/calendar` in both repos, from `feat/notebook` (event links need notebook pages). Same rules as the notebook parts: tests first, one commit per task, one heavy job at a time, stop below 2 GB free memory, nothing pushed.

1. **Docs.** Save this design as `docs/superpowers/specs/2026-12-22-calendar-design.md`.
2. **B1. Repeats**, `apps/calendar/recurrence.py`: plain functions, no database, following `apps/plans/pacing.py`. The riskiest part, so it goes first.
3. **B2. Calendars and events**, `service.py` and `routes.py`: `GET/POST/PATCH/DELETE /calendar/calendars`, `GET /calendar/events?from&to`, `POST /calendar/events`, `PUT/DELETE /calendar/events/{id}` with `scope` and `day`. Deleting a calendar says whether to move or delete its events. Use `verify_token` and the same 404 for missing and foreign items. Follow the error class and `_run` helper in `apps/notebook/`. Add indexes and routers in `manage.py`, and the new `get_database` targets in `tests/conftest.py`.
4. **B3. Layers and reminders**: `GET /calendar/layers?from&to`, `GET /calendar/reminders?from&to`.
5. **F1. The page**, `src/pages/Calendar.tsx`, lazy-loaded at `/calendar`: views, drag and resize, calendar list with show/hide, a "New event" button. The view and date stay in the address, so switching workspace keeps your place. Add it to `navGroups` in `src/lib/navigation.ts` after Exam plans.
   - Install `@fullcalendar/{core,react,daygrid,timegrid,list,interaction}` at exactly 6.1.22. Version 7 needs a date polyfill and is newer.
   - A failed drag goes back to where it was, with a message.
6. **F2. Event form**, `src/components/calendar/EventSheet.tsx`, in the existing `Sheet`: all fields, repeat, the three-way choice, notebook page picker (`NotebookService`). A deleted page shows "no longer available"; one in another workspace names it.
7. **F3. Layers** with switches, remembered in this browser. They look different from events and can't be dragged.
8. **F4. Reminders.**

Everything dragging does can also be done in the form, for keyboard and touch. Phones open in Agenda. On a full day, exams and events come before due reviews and past study. Notes and location are shown as plain text, never as HTML.

## Verification

**Backend tests** (`tests/test_calendar.py`)
- repeats: every rule, both end types, the 31st, 29 February, a clock change in both directions, an event over midnight, a series 10 years old
- all three scopes for change and delete, including a second split and a remaining count
- a changed or skipped day survives a new time for the whole series
- someone else's event, calendar or page is 404; deleting a workspace leaves events alone
- layers show only the current workspace; overdue cards count once, under today

**Browser**, with the existing throwaway-database setup and one flow at a time
1. Add a Monday and Wednesday class, move one, change this and following, delete all.
2. Drag and resize; a refused save goes back.
3. Hide a calendar, delete one and move its events.
4. Switch workspace: events stay, layers change.
5. A reminder fires once with two tabs open; a missed one shows on return.
6. Keyboard only, phone width, dark mode, and a browser in another time zone.
7. Notebook, Review and Exam plans still work.

Then the full `pytest` (only the 3 old `test_documents.py` failures allowed), `npm test`, `npm run lint` and `npm run build`. Check that FullCalendar isn't loaded on other pages.

**Going live:** no new settings. Deploy the backend before the frontend.

## Known limits

- No reminders while StudyBuddy is closed. Browsers also slow background tabs, so one can be up to about a minute late.
- "Missed" reminders are remembered per browser, so a second device may show one again.
- Due reviews for future days show only cards already scheduled.
- Past study leaves out quizzes and cards that have since been deleted.
- Not included: AI planning, task board, scheduled chats, calendar files or sync, sharing, and a "today" list on the Overview page.

## Still open from the notebook work

Part 4's test with the real AI (about 9 requests) hasn't been approved or run. Part 5 (import and export) isn't started. Neither blocks the calendar.
