# Gmail integration: build plan

Design: [`2026-12-24-mail-integration-design.md`](../specs/2026-12-24-mail-integration-design.md) (approved 2026-12-24). Read it first; the reasoning isn't repeated here.

## Ground rules

- **Two repos,** branch `feat/mail` in both. B* tasks commit in `nerd-RAG-backend/`, F* tasks at the repo root. Nothing is pushed.
- **Tests first,** one commit per task.
- **One heavy job at a time.** Check `free -h` first; stop below 2 GB available.
- While working: only the affected tests. Once per side at the end: full `pytest`, `npm test`, `npm run lint`, `npm run build`, one after another.
- No real Google or AI calls in tests. Mail text never goes in a log, an exception message or the database.

Order: B1 → B2 → B3 → B4 → B5 → F1 → F2 → F3 → F4 → V.

## Backend

### B1. Connection: `apps/integrations/`

`google.py` (async, `httpx`, no database):
- `auth_url(state, challenge, scopes)`, `exchange(code, verifier)`, `refresh(refresh_token)`, `revoke(token)`.
- `invalid_grant` raises `GrantRevoked`; anything else raises `IntegrationError` 502 without Google's response body.

`service.py`:
- `integrations`: unique `(user_id, provider)`. `integration_states`: `_id` is the SHA-256 of the state, with user, encrypted verifier, wanted scope, and a TTL index. The expiry is also checked in code, because TTL deletion can lag.
- `configured()`, `list_for`, `start_connect(user_id, organise)`, `finish_connect(user_id, state, code)`, `set_permissions`, `disconnect`, `access_token(user_id)`, `require(user_id, permission)`.
- The state is taken with one `find_one_and_delete` that includes the user, so it works once.
- The granted scopes come from Google's answer, not from what was asked: students can untick them.
- Reconnecting with a different address deletes the old address's findings and actions.
- Google leaves out the refresh token on some repeat sign-ins; keep the stored one then, if the address is the same.

Routes, prefix `/api/v1/integrations`: `GET ""`, `POST /gmail/connect`, `POST /gmail/callback`, `PATCH /gmail`, `DELETE /gmail`.

### B2. Gmail client: `apps/mail/gmail.py`

- `search(token, q, limit)` → ids, `read(token, id)` → a plain `Mail`, `labels`, `create_label`, `modify`, `create_draft`, `send`, `profile`.
- Text from `text/plain`; otherwise from HTML with tags, scripts and styles removed (standard library `html.parser`).
- A 401 means a stale token or revoked grant → "Reconnect needed"; 429 and 5xx → "try again". A timeout on `send` raises `SendUnknown`.

### B3. AI tasks

`mail` and `mail_check` in `TASKS` (`apps/chat/llm.py`, `apps/usage/service.py`), `limit_for`, `_TASK_NOUNS`, settings, `.env.example`. Update the two tests that list the tasks. For these tasks, failed replies log their length only.

### B4. Findings: `apps/mail/findings.py`

- `check(user_id, tz, force)`: claim the lock with one conditional update (expires after 5 minutes), read, ask, validate, save, move the position, release in `finally`.
- Unique index `(user_id, message_id, title, start)`, so repeating a batch adds nothing.
- `list_open`, `mark_added(event_id)`, `dismiss`, `save_to_knowledge_base(workspace_id)`.
- Shared `store_document(...)` taken out of `process_document`; uploads behave as before.

### B5. Ask, undo, send: `apps/mail/assistant.py`, `routes.py`

- `ask(user_id, text)`: plan → search → propose → check → run. Counted once.
- `undo(action_id)`, `send(reply_id, to, subject, body)`, `save_draft(...)`.
- Sending: `pending → sending` with one conditional update, then `sent`, back to `pending` after a clear refusal, or `unknown` after a timeout.
- Poisoned-mail cases in `scripts/injection_canary.py`.

Routes, prefix `/api/v1/mail`: `POST /check`, `GET /findings`, `PATCH /findings/{id}`, `POST /findings/{id}/knowledge-base`, `POST /ask`, `GET /actions`, `POST /actions/{id}/undo`, `POST /replies/{id}/send`, `POST /replies/{id}/draft`.

## Frontend

- **F1.** `Integrations.tsx`, `IntegrationCallback.tsx`, `integrationService.ts`, types, nav, routes.
- **F2.** `Mail.tsx` findings with `EventSheet`, `mailService.ts`, nav, route.
- **F3.** Ask box, action list with Undo, reply card; `UsageTask`, `NOUNS`.
- **F4.** `use-mail-check.ts` in `MainLayout`; prefill helper in `src/lib/mail.ts` with a test.

## V. Verification

As in the design. The browser walk-through needs a Google OAuth client. The injection canary makes real AI requests: ask first.
