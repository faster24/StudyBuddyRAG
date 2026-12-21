# Beta foundation: design

Date: 2026-12-21 · Status: draft, awaiting approval

Project 1 of 4 on the path to StudyBuddy as a SaaS product. Order: **beta foundation** → hosting (own project) → spaced repetition → exam study plan → source citations.

## Intent

StudyBuddy works today as a single-user tool: every AI call runs a Claude Code, Codex or Gemini CLI logged in on the backend machine, anyone can register, and nothing limits use. That can't serve real users: one personal subscription would carry everyone, its limits would cut everyone off at once, and nothing protects the owner from runaway AI bills.

This project makes the app safe to open to an **invite-only, free beta of students**, with the owner paying for AI. It is done when the app runs locally in API mode with invite codes, per-user daily limits, a global spend cap, cost tracking and an admin page, configured entirely by environment variables so the hosting project can deploy it.

Business context (decided): students first, teacher/centre plans later; no paywall during the beta; later, a paid plan will mean "higher limits", so usage counting built here is reused.

## Goals

1. AI calls go to paid provider APIs, with provider and model chosen **per task** in config.
2. Local development keeps running Claude models through the Claude Code CLI, chosen by one env setting.
3. Registration needs a valid invite code.
4. Per-user daily limits on AI features, shown to the student as simple counts.
5. Every AI call's real cost is recorded; a global daily spend cap pauses AI for everyone.
6. Upload limits that protect the server.
7. An admin page to see spend, manage invite codes and block users.

## Non-goals

- Payments, plans, pricing pages.
- Choosing the AI providers (owner decides later; nothing may assume one).
- Hosting, domain, HTTPS, backups (next project).
- Waitlist or invite emails; any email sending.
- Moving embedding into a background job.
- Per-user limit overrides, charts, exports in the admin page.
- Touching the backend gamification code (`apps/progress`); decided during spaced repetition.

## Anti-goals (would make it a failure even if it works)

- Any code path where an AI call skips the limit check or the usage record.
- Code that hard-codes a provider, so switching provider needs a code change.
- A student hitting a limit with a confusing error instead of a clear "limit reached, resets at midnight" message.
- Local CLI testing tripping the spend cap or limits in a way that blocks development.
- Existing accounts locked out.

## Constraints (from the codebase)

- Two repos: frontend at repo root (React 19, Vite, shadcn/ui); backend in `nerd-RAG-backend/` (FastAPI, MongoDB, Redis), its own git repo. Changes land in both.
- All AI goes through `llm_client` in `apps/chat/llm.py` (`complete`, `complete_json`). Callers: `apps/chat/service.py`, `apps/flashcards/service.py`, `apps/quizzes/service.py`, and the provider test in `apps/chat/routes.py`.
- The CLI client flattens messages into one prompt with nonce-tagged blocks (`flatten`) as a prompt-injection defence. API mode should send real system/user/assistant roles but keep the same rule that document text is untrusted data (keep `UNTRUSTED_RULE`'s intent in the system prompt and keep context in tagged blocks).
- Config is `pydantic_settings` in `core/settings.py`, read from `.env`.
- Roles exist (`student`, `teacher`, `admin`) with `require_admin` in `core/auth_dependencies.py`. Admin endpoints exist in `apps/auth/routes.py`.
- Auth is JWT. `verify_token` (`core/middleware.py`) loads the user on every request and rejects accounts with `disabled` set; login and refresh check it too (`apps/auth/service.py`).
- The flashcard requests already send the browser IANA timezone (`apps/flashcards/schemas.py`).
- Upload route: `apps/documents/routes.py`, current 50 MB limit checked after reading the whole file; `chunk_size`/`chunk_overlap` come from the form.
- Frontend Settings page has a per-user AI provider picker (`llm_provider` on the user).

## Approaches considered

Where limits are checked and usage recorded:

- **A. Inside the shared AI client (picked).** The one class every AI call goes through checks the user's limit and the global cap before the call and writes a usage record after it. Nothing can bypass it. Callers pass the user and the task.
- B. FastAPI dependency per route. Visible per route, but runs before the call so can't record real cost; logic ends up split.
- C. HTTP middleware counting requests. Counts requests, not AI calls, and knows nothing of cost; fails goal 5.

Picked A because one place enforces the rules and records cost. Upload limits are the exception: checked in the upload route, since uploads don't use AI.

Provider access, decided: one multi-provider library, **LiteLLM**, because it gives one call format across providers and reports per-call cost, which goal 5 needs. Rejected: one provider hard-wired (owner wants per-task choice), hand-written clients per provider (more code, cost per provider by hand), LangChain chat models (no equivalent cost reporting).

## The design, as decided

### 1. AI client modes

- Env setting `LLM_MODE`: `cli` (default for development) or `api`.
- `cli` mode: today's `CliClient`, **Claude Code only**. Codex and Gemini support is removed (`PROVIDERS`, `resolve()`, `provider_for` shrink to Claude). Records usage with cost 0.
- `api` mode: a new client on LiteLLM with the same `complete` / `complete_json` interface.
- Per-task config, one provider/model string per task, for example `LLM_MODEL_CHAT`, `LLM_MODEL_FLASHCARDS`, `LLM_MODEL_QUIZZES` (LiteLLM model strings such as `<provider>/<model>`). API keys come from the env variables LiteLLM reads for each provider.
- Pricing *(my call)*: cost comes from LiteLLM's price table, with optional per-model price overrides in config. In `api` mode the backend **refuses to start** if a configured model has no known price, so cost can never silently be $0 and skip the cap. Needs a test.
- Tasks: `chat`, `flashcards`, `quizzes`.
- The per-user provider picker is removed: from Settings (frontend), and `llm_provider` stops being used for routing. The `/llm/providers` and `/llm/test` endpoints become admin-only (useful to check CLI mode) or are removed; builder's call.

### 2. Usage recording and limits (inside the client)

Before each AI call:
1. If the user is blocked → refuse.
2. If AI is paused (manual switch or today's global spend ≥ cap) → refuse with a "AI is paused, try later" message.
3. If the user's count for this task today ≥ the task's limit → refuse with a 429 and a message naming the limit and that it resets at midnight. Admins skip this check. Teachers get student limits for now *(my call: no teacher plan exists yet)*.

Limits apply in `cli` mode too *(my call)*, so the same code path is tested locally. Developers test unlimited flows with an admin account or raise limits in `.env`.

After each provider call, write a usage record: user id, task, mode, provider, model, input/output tokens, cost in USD, timestamp, the user's local day, and whether it **counted** toward the student's limit *(my call)*:
- Any call the provider billed (including replies that later fail JSON parsing or validation) is recorded with its cost, so the spend cap sees real spend.
- Only calls that gave the student a usable result count toward their daily limit. So the record is written by the client, and the feature marks it counted after validating the output (or the client exposes a way to do so; builder's call).

Limits, all config:

| Task | Default daily limit |
|---|---|
| Tutor chat messages | 50 |
| Flashcard sets | 5 |
| Quizzes | 5 |

- Global daily spend cap: `AI_DAILY_SPEND_CAP_USD`, default **5.00**, counted on the server's UTC day.
- The student's day resets at midnight in their own timezone *(my call, to stop timezone-hopping for extra allowance)*: the timezone is **stored on the user** the first time a request sends one (browser IANA timezone, as flashcards already send), and later requests don't change it. Missing or invalid → UTC. Changing it is out of scope for the beta; an admin can edit it in the database.
- The pause switch is stored in the database so the admin page can flip it without a redeploy.
- Students can see what's left: an endpoint returns today's used/limit per task; the frontend shows it (for example "38 messages left today") near each feature. Placement is the builder's call.

### 3. Invite codes

- Admin creates a code: the code text (admin-typed or generated), max sign-ups, optional expiry date.
- Registration requires a valid code: exists, not disabled, not expired, sign-ups used < max. Using it increments the count atomically (no two users taking the last slot).
- The user record stores which code they used.
- Admins can disable a code; disabled codes stop new sign-ups, existing users are unaffected.
- **Existing accounts keep working without a code.** Only new registrations need one.
- Frontend Register page gets an "Invite code" field with a clear error for invalid/full/expired codes.
- Creating the first admin still uses `scripts/create_admin.py` (no code needed).

### 4. Upload limits

- Max file size **20 MB** (`max_file_size_mb` default changes 50 → 20). Reject as soon as the stream passes the limit, not after reading the whole file.
- Max **50 documents stored per user**; max **10 uploads per day** per user (same local-day rule).
- `chunk_size` / `chunk_overlap` from the form are ignored for non-admins; the server's settings apply.
- All three numbers are config.

### 5. Blocking

- Admin can block and unblock a user. Block **reuses the existing `disabled` flag**, which every request, login and token refresh already checks, so blocking takes effect immediately. No new field.

### 6. Admin page

A frontend page, linked in the sidebar for admins only, with backend endpoints behind `require_admin`:

```
Admin ─────────────────────────────────────────────
 Today   AI spend $1.84 / $5.00 cap   ·  42 active users
         [Pause AI for everyone]

 Invite codes                          [+ New code]
  BETA-UNI1   23 / 30 used   expires Jan 31   [Disable]
  BETA-TUTOR   4 / 10 used   no expiry        [Disable]

 Users (sorted by spend, last 7 days)
  Name        Code        Msgs  Sets  Uploads  Spend
  Aye Chan    BETA-UNI1    310    18       9   $0.92
  ...                                          [Block]
```

- Today: spend vs cap, active users today (users with any usage record), pause/resume switch.
- Invite codes: list, create, disable.
- Users: last 7 days of usage counts and spend, heaviest spend first, block/unblock. "Sets" = flashcard sets + quizzes.

## Left to the builder

- Collection names, document shapes and indexes (an index on usage by user and day is expected).
- How the client receives user and task (extra arguments are fine).
- Exact wording of limit and pause messages, within the anti-goals above.
- Where the remaining-uses counts appear in the UI.
- Whether `/llm/providers` and `/llm/test` are removed or made admin-only (only Claude Code remains in `cli` mode).
- Generated code format.
- Tests: the limit check, the cap, invite redemption (including the last-slot race) and upload limits each need tests in `nerd-RAG-backend/tests`.
