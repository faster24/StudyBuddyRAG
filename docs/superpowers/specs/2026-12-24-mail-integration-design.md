# Integrations and Gmail: found events and AI mail help

Date: 2026-12-24 · Status: approved · Builds on the calendar (`2026-12-22-calendar-design.md`)

## Context

Exam changes and deadlines arrive by mail and get missed. Students will be able to connect their own Gmail. StudyBuddy finds important events in it, and the student decides what goes to the calendar or the knowledge base. With permission, the AI also organises mail and writes replies. A new Integrations page hosts this and later services.

(That purpose is our reading of the request, not something the user stated.)

## Decided with the user, 2026-12-24

| Topic | Choice |
|---|---|
| AI powers | Organise, draft, and send. Every send needs the student's approval |
| First mailbox | Gmail |
| Mail checks | On opening StudyBuddy and regularly while it's open. No background worker |
| Found events | Suggested; the student adds to calendar, saves to knowledge base, both, or dismisses |
| Approach | A: a Mail page where the AI proposes and the app acts |

### Approaches considered
- **A. Mail page, app acts (picked).** AI tools stay off; works in both `cli` and `api` mode. One round per request.
- **B. Same engine in tutor chat.** Mixes private, account-level mail with workspace chats. Can be added later.
- **C. AI calls mail tools itself.** More flexible, but easier for a malicious mail to steer, costs more, and reopens the CLI lockdown.

**Non-goals:** Outlook/IMAP, a full inbox reader, attachments, deleting or forwarding mail, auto-send rules, alerts while the app is closed, Google Calendar sync.

**It has failed if:** mail is sent without approval, text in a mail can trigger something the student didn't ask for, or mail contents end up in logs.

## How it works (our calls, unless listed above)

### Integrations page (`/integrations`, under Account)
- One card per service: status, connected address, permissions, Connect / Reconnect / Disconnect. Only Gmail for now; no empty "coming soon" cards and no plugin framework.
- Before connecting, it says plainly that mail text is sent to the AI provider.
- Switches: **Find important events** (on), **Organise and draft** (off), **Send after I approve** (off, needs the one above).
- Google scopes: connecting asks for `gmail.readonly`. Turning on Organise asks Google again, for `gmail.modify`. **Google's `gmail.modify` already includes sending**, so the Send switch is enforced by StudyBuddy, and the page says so.
- Disconnect revokes access at Google and deletes the tokens, findings and activity. Saved calendar events and knowledge base notes stay. If revoking fails, local data is still deleted and the student gets a link to Google's own access page.

### Google sign-in
- The backend creates the Google address, with PKCE and a one-time `state` that lasts 10 minutes and is tied to the user. Google returns to the frontend route `/integrations/callback`, which posts the code with the student's normal login. A `state` from another account is refused.
- Tokens are encrypted with Fernet (`cryptography`, installed; add it to `requirements.txt`) and never sent to the browser. Use `httpx`, already a dependency, not Google's library.
- An expired or revoked grant sets the status to "Reconnect needed". This will happen **every 7 days** until Google reviews the app. Never return 401 for it: the frontend reads 401 as an expired StudyBuddy login.
- Without the Google settings, the card says "Not available" and the rest of the app works.

### Storage (account-level: no `workspace_id`, not in `_content_collections()`)
- `integrations`: user, provider, address, encrypted token, granted scopes, switches, status, check position. Unique per user and provider.
- `mail_findings`: message id, title, kind, date/time, sender, subject, short quote, whether it's in the calendar or dismissed, `doc_id`.
- `mail_actions`: what was done, for Undo and for pending replies; kept 30 days.
- Full mail text is never stored.

### Finding events
- `use-mail-check.ts` in `MainLayout`, beside the reminders hook, calls `POST /mail/check` on open and every 30 minutes. The server skips it if the last check was under 15 minutes ago, and a lock stops two tabs checking at once. "Check now" skips the wait, not the lock.
- The first check covers 14 days; later ones continue from the last position. Inbox only, without Promotions and Social. Oldest first, 15 mails per AI call, each cut to 4,000 characters. The position moves only after results are saved, so a failure loses nothing. No new mail means no AI call.
- Each result must name a mail from that batch, have a real date that hasn't passed, and quote text that is really in that mail. Anything else is dropped.
- New findings show one message: "3 things found in your mail".
- **Add to calendar** opens the existing `EventSheet`, prefilled, with a 1-day reminder. It already accepts starting values.
- **Save to knowledge base** adds the details and the quote, not the whole mail, to one "Important mail" document in the current workspace. One document, because a file per event would use up the 50-document limit. The new version is saved before the old one is removed. It doesn't use an upload.

### Asking the AI to manage mail
1. The AI sees **only the student's request** and returns a Gmail search plus the kinds of action asked for.
2. The app runs the search (25 mails at most). The AI then sees those mails and returns an answer and actions.
3. The app checks every action, then runs or shows it.

Checks, all in code:
- Allowed kinds: archive, mark read/unread, add label, draft. No delete, forward or filters.
- An action must be of a kind found in step 1, on a mail from step 2, and permitted by the switches. So a mail can't introduce a new kind of action.
- Replies go only to people already in that conversation. A new mail goes only to an address the student typed.
- Organising runs straight away, is listed, and has **Undo**.
- Replies appear as a card showing To, Subject and text. Subject and text can be edited; To can't, so the address is always one the app has checked. **Send** sends exactly what's on screen. Without the Send switch, the button is "Save to Gmail drafts".
- A reply can be sent once, even on a double click. If Google's answer is lost, it says "Check your Sent folder" and doesn't retry.
- Mail is shown as plain text, never HTML or remote images.

### Limits and privacy
- Two new AI tasks, so automatic checks don't use up requests: `mail` (20 a day; both steps count as one) and `mail_check` (20 AI calls a day). Both count toward the spend cap.
- `complete_json` in `apps/chat/llm.py` logs up to 500 characters of a bad reply, and the CLI client logs failed output. For mail tasks, log only the length.

## Build order

New branch `feat/mail` from `feat/calendar` in both repos. Tests first, one commit per task, one heavy job at a time (check `free -h`, stop below 2 GB), nothing pushed.

1. **Docs.** Save this as `docs/superpowers/specs/2026-12-24-mail-integration-design.md`.
2. **B1. Connection:** `apps/integrations/{service,routes,google}.py`; settings, `.env.example`, indexes and router in `manage.py`, `get_database` targets in `tests/conftest.py`. Routes: list, connect, callback, change switches, disconnect.
3. **B2. Gmail client:** `apps/mail/gmail.py`: search, read (text from MIME), labels, draft, send. Build mail with `email.message.EmailMessage`, which refuses line breaks in headers.
4. **B3. AI tasks:** `TASKS` in `llm.py` and `usage/service.py`, limits, nouns, log change.
5. **B4. Findings:** `apps/mail/findings.py`. Move the chunk-and-save part of `process_document` (`apps/documents/routes.py`) into a shared function, keeping its error handling, and use it for the "Important mail" document.
6. **B5. Ask, undo, send:** `apps/mail/assistant.py`, `apps/mail/routes.py`; add mail cases to `scripts/injection_canary.py`.
7. **F1. Integrations page** and callback: `src/pages/Integrations.tsx`, `integrationService.ts`, `navigation.ts`, `App.tsx`.
8. **F2. Mail page:** `src/pages/Mail.tsx`, `mailService.ts`, findings list with `EventSheet`; nav item under Study. When not connected, it links to Integrations.
9. **F3. Ask box,** action list, reply card; `UsageTask` in `type.ts` and `NOUNS` in `UsageLeft.tsx`.
10. **F4. Automatic checks:** the hook and its message.

After approval, the detailed task plan is written to `docs/superpowers/plans/` before any code.

## Verification

**Backend tests, with a fake Gmail and a fake AI**
- `state`: reused, expired, or from another user is refused; tokens are encrypted in the database and absent from every response
- a revoked grant gives "Reconnect needed", not 401; disconnect deletes everything listed
- findings: made-up mail, false quote, past or impossible date dropped; no duplicates; a failed AI call doesn't move the position; two checks at once run one
- assistant: a kind not asked for, a mail outside the search, a stranger's address and a switched-off permission are all refused
- send: double click sends once; the sent text equals the approved text; Undo restores labels
- another user's findings and replies are 404; deleting a workspace leaves mail data alone; no mail text in logs

**In the browser,** with a test Gmail account: connect, find an exam mail, add it to the calendar, save it and ask the tutor about it, archive and undo, edit and send a reply to yourself, disconnect. Then keyboard only, phone width and dark mode.

**Injection canary** with poisoned mails: real AI requests, so ask before running.

Then full `pytest` (only the 3 old `test_documents.py` failures allowed), `npm test`, `npm run lint`, `npm run build`.

## Needed from you
- A Google Cloud project with the Gmail API on, an OAuth client, and test users added. Needed for browser testing, not for B1–B5.
- New settings: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `INTEGRATIONS_KEY`, `LLM_MODEL_MAIL`, `LLM_MODEL_MAIL_CHECK`. In `api` mode **the backend won't start without the two models**, so set them before deploying. Losing `INTEGRATIONS_KEY` means everyone reconnects.

## Known limits
- Gmail without Google's review: 100 test users in total, reconnect every 7 days. A public launch needs the review and a security assessment, which can take several weeks or longer.
- Mail that arrives while StudyBuddy is closed is found on the next visit; reminders also need it open.
- "Exam moved" mail shows as a new finding. It doesn't change the existing event.
- Events mentioned only in attachments or images are missed, and the AI can miss others. The page says not to rely on it alone.
