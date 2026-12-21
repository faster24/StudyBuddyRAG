# Beta foundation: build plan

Design: [`docs/superpowers/specs/2026-12-21-beta-foundation-design.md`](../specs/2026-12-21-beta-foundation-design.md) (approved 2026-12-21). Read it first; this plan does not repeat its reasoning.

## Ground rules

- **Two repos.** Backend tasks (B*) commit in `nerd-RAG-backend/`; frontend tasks (F*) commit at the repo root. Branch both: backend `feat/beta-foundation` off its current branch `feat/local-jwt-auth`; frontend `feat/beta-foundation` off `feat/backend-integration`.
- **Test first** where there's behaviour: write the failing test, make it pass, commit. Backend tests use the `test_db` fixture in `tests/conftest.py`; add any new module that calls `get_database()` to its `targets` list.
- One commit per task, Conventional Commits.
- Run `pytest` (backend) and `npm run build` (frontend) before each commit that touches that side.
- Note: the backend still carries the gamified chat persona ("Elder Wei") and `apps/progress`. Don't touch them here (design non-goal).

Order: B1 → B2 → B3 → B4 → B5 → B6 → B7 → B8 → F1 → F2 → F3 → F4 → V. B-tasks are sequential; F-tasks need B5–B8 running locally.

---

## Backend

### B1. Settings

`core/settings.py`: add, with defaults from the design:

- `llm_mode: Literal["cli","api"] = "cli"`
- `llm_model_chat`, `llm_model_flashcards`, `llm_model_quizzes: str = ""` (LiteLLM model strings; required in api mode)
- `llm_price_overrides_json: str = ""` → property parsing `{"model": {"input_per_mtok": x, "output_per_mtok": y}}`
- `ai_daily_spend_cap_usd: float = 5.0`
- `limit_chat_per_day: int = 50`, `limit_flashcards_per_day: int = 5`, `limit_quizzes_per_day: int = 5`
- `max_file_size_mb`: 50 → **20**; `max_documents_per_user: int = 50`; `max_uploads_per_day: int = 10`

Update `.env.example` (create if missing) with every new key, commented. No test needed beyond import.

### B2. Usage store and day math — `apps/usage/`

New app `apps/usage/` with `service.py`:

- Collections: `ai_usage` (one record per provider call) and `ai_settings` (single doc: `{_id: "global", paused: bool}`). Index `ai_usage` on `(user_id, local_day, task)` and on `utc_day`.
- `local_day(user) -> "YYYY-MM-DD"` using the user's stored `timezone` (UTC fallback).
- `remember_timezone(user_id, tz)`: set `timezone` on the user **only if unset** and `tz` is a valid IANA name (`zoneinfo`).
- `record(user_id, task, mode, provider, model, in_tok, out_tok, cost_usd, counted) -> id`; `mark_counted(id)`.
- `used_today(user_id, task) -> int` (counted records only), `spend_today_utc() -> float` (all records).
- `is_paused() / set_paused(bool)`.

Tests (`tests/test_usage.py`): timezone set once and never overwritten; invalid tz ignored; `used_today` ignores uncounted records; day boundary in a non-UTC timezone; spend sums uncounted records too.

### B3. Limit gate

In `apps/usage/service.py`, `check_allowed(user, task)` raising `LLMError` (reuse the class from `apps/chat/llm.py`; never 401/403):

1. `user.disabled` → error (defensive; middleware already rejects).
2. `is_paused()` or `spend_today_utc() >= cap` → 503 "AI is paused, please try again later."
3. role != admin and `used_today >= limit(task)` → 429 naming the limit and "resets at midnight".

Teachers use student limits. Applies in both modes.

Tests: each branch; admin bypasses limit but **not** pause/cap; teacher limited.

### B4. API client and pricing — `apps/chat/llm.py`

- Add `litellm` to `requirements.txt` (pin a version).
- `ApiClient` with the same `complete(messages, *, user, task, timeout)` / `complete_json(...)` signatures. Sends real roles: system prompt = existing system content + `UNTRUSTED_RULE` intent; document context and prior turns stay in nonce-tagged blocks (reuse the tagging from `flatten`, but as separate messages, not one prompt).
- Model per task from settings. Cost from `litellm.completion_cost`, overridden by `llm_price_overrides`.
- Startup check (called from `manage.py` lifespan/startup) in api mode: every task has a model and every model has a price (LiteLLM table or override); otherwise raise and refuse to start.
- `CliClient`: drop Codex and Gemini (`PROVIDERS` → Claude only; remove `resolve`/`provider_for`/`LOGIN_COMMANDS` entries accordingly). Same new signature; cost 0.
- Both clients: `check_allowed` before the call; after the provider returns, `record(..., counted=False)` and return the record id with the reply (`LLMReply.usage_id`). If the provider call itself fails, no record.
- `llm_client` chosen by `settings.llm_mode`.

Tests (`tests/test_llm_client.py`, mock `litellm.acompletion`): blocked by gate before any provider call; record written with cost; startup check fails for unpriced model and passes with an override; CLI path records cost 0 (mock subprocess).

### B5. Wire the three features

- `apps/chat/service.py`, `apps/flashcards/service.py`, `apps/quizzes/service.py`: pass `user` and `task`; after the output validates, `mark_counted(reply.usage_id)`. Flashcards/quizzes: a reply that fails JSON parse or yields no usable items stays uncounted.
- Every AI request schema accepts optional `timezone`; routes call `remember_timezone` (flashcards already send it; add to chat and quizzes).
- Remove `llm_provider` routing. `/llm/providers` and `/llm/test` in `apps/chat/routes.py`: make admin-only (`require_admin`) and Claude-only.
- New `GET /usage/today` → `{chat: {used, limit}, flashcards: {...}, quizzes: {...}, uploads: {...}}` for the current user.

Tests: a successful chat increments `used_today`; a quiz with invalid JSON does not; limit reached returns 429 from each feature route.

### B6. Invite codes and registration

- `apps/invites/` with collection `invite_codes`: `{code (unique), max_uses, used, expires_at|null, disabled, created_at, created_by}`.
- `redeem(code)`: single `find_one_and_update` with filter `{code, disabled: false, used < max_uses, expires_at null or > now}` and `$inc used` — atomic, so the last slot can't be taken twice. Returns a reason on failure: not found / disabled / expired / full.
- `UserCreate` gains required `invite_code`. `auth_service.register_user` redeems before creating the user and stores `invite_code` on the user. If user creation fails after redeeming, decrement `used`.
- `scripts/create_admin.py` unchanged (no code).

Tests: valid code registers and increments; each failure reason; two concurrent redemptions of the last slot → exactly one succeeds (use `asyncio.gather` or two threads); existing users still log in.

### B7. Upload limits — `apps/documents/routes.py`

- Read the upload in chunks and reject with 413 once past `max_file_size_bytes`, before reading the rest.
- Before processing: count the user's documents (≥ `max_documents_per_user` → 409) and today's uploads (≥ `max_uploads_per_day` → 429). Track uploads as `ai_usage`-style records with `task="upload"`, cost 0, counted, or a dedicated counter; builder's call, but `used_today(user, "upload")` must work for `/usage/today`.
- Non-admins: ignore form `chunk_size`/`chunk_overlap`, use settings.

Tests: oversized file rejected without full read (assert on bytes read or use a generator); 51st document rejected; 11th upload of the day rejected; non-admin chunk params ignored, admin's honoured.

### B8. Admin API — `apps/admin/routes.py`

All behind `require_admin`, router included in `manage.py`:

- `GET /admin/overview` → `{spend_today, cap, active_users_today, paused}`
- `POST /admin/pause` `{paused: bool}`
- `GET /admin/invites`, `POST /admin/invites` `{code?, max_uses, expires_at?}` (generate if code omitted), `POST /admin/invites/{code}/disable`
- `GET /admin/users` → last 7 days per user: name, email, invite_code, chat count, sets (flashcards + quizzes), uploads, spend; sorted by spend desc. Use one aggregation.
- `POST /admin/users/{uid}/block` and `/unblock`: set `disabled`, and bump `token_version` on block so live sessions end.

Tests: non-admin gets 403 on each; block makes the user's next request 401; aggregation totals match seeded records.

---

## Frontend

### F1. Register with invite code

`src/schemas/authSchemas.ts`: required `invite_code` (trimmed, non-empty). `src/pages/Register.tsx`: "Invite code" field; show the backend's reason (not found / expired / full / disabled) as the field error. `src/types/type.ts` + `authService.ts` payload.

### F2. Remove the provider picker

`src/pages/Settings.tsx`: remove the AI provider section and its service calls/types (`llm_provider`, `PROVIDER_LABELS`, `LlmProvider`). Keep the rest of Settings.

### F3. Remaining uses and limit errors

- `src/services/usageService.ts`: `GET /usage/today`.
- Show "N left today" on Chat, Flashcards, Generate Quiz and Knowledge Base upload (placement: near the submit button). Refresh after each successful action.
- Send `timezone` (`Intl.DateTimeFormat().resolvedOptions().timeZone`) with chat and quiz requests, as flashcards already do.
- 429 and 503 messages from the backend shown as-is in the existing error alerts/toasts.

### F4. Admin page

- `src/pages/Admin.tsx` and `src/services/adminService.ts`, laid out per the design's sketch: Today card (spend/cap, active users, Pause/Resume), Invite codes (list, create form with code optional, max uses, optional expiry; Disable), Users table (sorted by spend; Block/Unblock with confirm).
- Route `/admin` in `src/App.tsx`, guarded for `role === "admin"` (redirect others to `/dashboard`).
- `src/lib/navigation.ts`: "Admin" item shown only to admins (filter by role where the sidebar renders).
- Use existing `ui/` components (Card, Button, Input, Badge, Alert). No new dependencies.

---

## V. End-to-end check

1. `LLM_MODE=cli`: create admin with `scripts/create_admin.py`, log in, create code `BETA-TEST` (max 2). Register two students with it; a third is refused as full.
2. As a student, set `LIMIT_CHAT_PER_DAY=2`, send 3 messages: third refused with the reset message; counter shows 0 left.
3. Upload a 25 MB file: refused. Upload a 1 MB PDF: works, counter decrements.
4. Admin page: spend $0.00 (cli), student rows show counts; Block one student → their next action logs them out.
5. Pause AI → chat refused for everyone, including admin; Resume.
6. `LLM_MODE=api` with an unpriced model string → backend refuses to start with a clear message.
7. `pytest` green, `npm run build` and `npm run lint` clean.

## Out of scope (from the design)

Payments, provider choice, hosting, waitlist/email, background embedding, per-user overrides, charts/exports, `apps/progress`.
