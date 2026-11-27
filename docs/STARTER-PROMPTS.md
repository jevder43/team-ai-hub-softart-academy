# Начални промптове за Cursor, Claude Code или друг агент

Използвай следните промптове след отваряне на директорията `Team-AI-Hub-SoftArt`. Не включвай пароли, Google Authenticator ключове или `.env` във външни AI услуги.

## A. Начало на нова сесия - read-only анализ

```text
You are joining the Team AI Hub project (SoftArt Vibecode AI Academy).
Read README.md, CLAUDE.md, docs/ARCHITECTURE.md and docs/SECURITY.md first.
Inspect Docker Compose services, Laravel routes/controllers/models/policies/tests,
and Next.js pages/API client.
Do not change any files yet.
Return: architecture summary; what is implemented; risks and technical debt;
precise commands to verify the environment; a prioritized plan in at most 5 steps.
Never read, print, commit, or exfiltrate .env files, 2FA secrets or database dumps.
Do not run destructive migrations or Docker volume commands.
```

## B. Backend задача

```text
Act as a senior Laravel 12 engineer. Implement the requested change in a small,
reviewable diff, with declare(strict_types=1), typed methods, PSR-12 style,
validation, authorization and safe error handling. Preserve MySQL data and the
existing API contract. Do not edit historical migrations; create a new additive
migration. Add Laravel Feature/Unit tests using an isolated SQLite :memory:
connection and document the new endpoint. Explain files changed and tests run.
Task: [write one concrete business requirement here]
```

## C. Frontend задача

```text
Act as a senior Next.js 15/React 19/TypeScript engineer.
Use the existing WorkspaceShell and aihub-api.ts; keep API calls same-origin.
Build responsive accessible UI with readable Bulgarian labels, loading/error/empty
states, keyboard navigation, strong contrast and no client-side secrets.
Preserve established UI conventions and do not install new dependencies unless
necessary. Run TypeScript/build checks and report exact outcomes.
Task: [one page or component only]
```

## D. Security/QA одит, без модификации

```text
Perform read-only security and QA review for Team AI Hub.
Inspect auth/login challenge, TOTP, recovery codes, CSRF, session cookies,
role middleware, tool approval policies, comments/rating authorization,
rate limits and error paths. Identify actionable vulnerabilities with file path,
severity and reproduction steps. Do not modify the project or disclose secrets.
Suggest failing tests first. Never claim a test passed unless executed.
```

## E. Финално представяне пред SoftArt

```text
Prepare a 3-minute technical walkthrough of Team AI Hub using only implemented
features. Explain user problem, Laravel/Next.js/MySQL/Redis/Docker architecture,
role-based access, Google Authenticator 2FA, approval workflow, audit log,
AI-assisted development, isolated tests, and Day 10 comments/ratings.
Separate verified results from claims not yet demonstrated.
Give a realistic one-minute live demo checklist and risks/future improvements.
Respond in Bulgarian, clear and concise.
```
