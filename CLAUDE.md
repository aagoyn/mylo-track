# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Mylo Track: a single Node/Express (ESM) process that hosts two Telegram bots (Spending and Calorie) plus a web "Personal Hub" dashboard (Mood, Journal, Wishlist, Vault, Skincare, Clocked!, Grind). Supabase holds the data, Gemini provides the AI, and the app deploys to Render as one web service. The README (in Indonesian) has the full feature list and setup steps.

The user mostly uses the **web dashboard** now, not the Telegram bots, so put web work first.

## Commands

- `npm install`, then `npm start` (`node src/server.js`). The app runs at `http://localhost:3000/login` and redirects to `/hub` after login.
- `node scripts/add-user.js <username> <password> <phone>` adds an account. `phone` is the **Telegram chat ID**, not a phone number.
- `node --check <file>` is a quick syntax check. There is no build step, linter or test suite.
- DB schema: `supabase/schema.sql`. It is idempotent (`create table if not exists`, `alter table ... add column if not exists`, no drops). It is run manually in the Supabase SQL Editor. When you add a table or column, append it there the same idempotent way.

Required env vars are documented in `.env.example`: Gemini, Supabase service key, two Telegram tokens, `SESSION_SECRET`, VAPID keys, and optional `GROQ_API_KEY`/`ANTHROPIC_API_KEY` fallbacks.

## Architecture

- **`src/server.js`** mounts every feature router on one express app. `express.static("public")` serves the favicons/icons, `manifest.json` and `sw.js` (PWA + web push). On listen, the app registers the Telegram command menus and starts `push-scheduler`.
- **Feature module pattern.** Each feature folder (`src/spending`, `src/calorie`, `src/hub/<feature>`) has:
  - `router.js`: an Express router with absolute paths such as `/hub/vault/...`, guarded by `requireAuth` from `shared/auth.js` (sets `req.user = { username, phone }`).
  - `supabase.js`: all queries for that feature.
  - `dashboard.js`: **server-rendered HTML as template strings** (no frontend framework or bundler). Client JS is inlined as `<script>` strings.
  - optional `gemini.js` for AI calls.
- **User identity = `phone`** (the Telegram chat ID). Every table is keyed by `phone`. The `app_users` table controls who may log in and who may use the bots, and it is shared across the bots and the dashboard. Sessions are an HMAC-signed cookie (`shared/auth.js`), not a DB-backed session.
- **Shared UI**: `src/shared/dashboard-layout.js` holds the global CSS, `escapeHtml`, nav/bottom nav, icons, SVG chart helpers, and form/overlay/AJAX helper scripts. Reuse these instead of writing new styles or charts, and always `escapeHtml` user data in templates.
- **AI calls** go through `src/shared/gemini-json.js`. It sends JSON-mode prompts to Gemini Flash and falls back (Groq, text-only; then Claude Haiku 4.5, vision-capable) only on retryable errors (429/5xx/network). The calls are stateless. In Skincare, AI output is only a *suggestion*: rules become active only after the user approves them, and `routine-engine.js` is deterministic and never calls AI.
- **Timezone**: all "today" logic uses WIB (UTC+7) through manual offset helpers (e.g. `todayDateKeyWib`, `dayOfWeekWib` in `hub/clocked/supabase.js` / grind). Don't use the server's local time.
- **Grind** (`src/hub/grind`) is the most complex module. Weekly plans can be "virtual" (derived from `gym-program.js` defaults, with no `grind_plans` row) and are materialized when acted on. `gym-page.js` is the standalone `/hub/grind/gym` workout tracker with heavy inline client JS.

## Gotchas

- **Express route order**: register literal-segment routes (e.g. `/hub/grind/plan/gym/move-to-tomorrow`) **before** param routes with the same number of segments (`/hub/grind/plan/:id/...`). Otherwise `gym` is captured as `:id` and the bigint query fails.
- Telegram bot replies are in Indonesian. Web dashboard UI text is in English. Code comments are mostly in Indonesian.
- Every page has its own favicon PNG in `public/icons/`.

## Token budget

Keep sessions cheap. These rules apply to every task in this repo:

- **Locate code with CodeGraph first** (`codegraph_explore`, or `codegraph explore "<query>"` in the shell). Don't start with grep + full-file reads, and don't spawn an Explore/general-purpose subagent for lookups CodeGraph can answer.
- **Never Read these whole**: `src/hub/grind/dashboard.js` (~2.2k lines), `src/shared/dashboard-layout.js` (~1.4k), `src/hub/grind/gym-page.js` (~1.2k), `src/calorie/router.js`, `src/hub/grind/router.js`, `src/hub/grind/supabase.js`, `src/hub/dashboard.js`, `src/spending/router.js`. Grep for the symbol/route/CSS class, then Read with `offset`/`limit` around it.
- **Don't open** `package-lock.json`, `node_modules/`, `public/icons/*.png`, or `supabase/schema.sql` in full (grep the table name instead).
- **Reuse before reading**: for UI work, grep `dashboard-layout.js` for the helper/class you need rather than reading the whole file to "learn the style".
- **Verify narrowly**: `node --check <file>` for each edited file. Only start the server / open a browser when a UI change genuinely needs visual confirmation, and only check the page that changed.
- **No subagents or Workflows** unless the task truly spans many unrelated files or the user asks. Never `fork` for simple lookups.
- **Browser checks go to a low-effort subagent** (the one allowed exception to the rule above). Whenever Chrome is needed (`mcp__claude-in-chrome__*`, `/run`, screenshots, clicking through the dashboard), don't drive the browser from the main session. Spawn **one** `Agent` with `subagent_type: "general-purpose"` and `effort: "low"` (never `fork`). Give it a narrow brief: the exact URL (e.g. `http://localhost:3000/hub/...`), what to check, and whether the server is already running. Ask it to report back in a few lines (pass/fail + what looked wrong), not screenshot dumps or page text.
- **Short answers**: no file dumps, no recap of unchanged code, no option surveys. Summarize what changed in a few lines.
- Suggest `/compact` after a long implementation phase and `/clear` when switching to an unrelated feature.

## Conventions

- Never add a `Co-Authored-By` trailer to commits.
- Don't publish previews via Artifacts. Keep them as local files.
- Commit messages follow `feat:` / `fix:` prefixes.
