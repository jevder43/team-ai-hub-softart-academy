# Team AI Hub - instructions for AI development agents

Read `README.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md` before proposing edits. Stack: Laravel 12 / PHP 8.2, Next.js 15 / React 19 / TypeScript, MySQL 8, Redis 7, Docker Compose.

- Inspect first, plan small changes, then implement only approved scope.
- Backend: `declare(strict_types=1)`, typed methods, PSR-12, Form Requests, policies, service layer, meaningful exceptions, tests.
- Frontend: typed components, accessible Bulgarian UI, responsive states, use existing same-origin `aihub-api.ts` client.
- Preserve existing records, user accounts and 2FA; create additive migrations only.
- Do not run destructive migrations, Docker volume deletion, deploy publicly or access secrets without explicit approval.
- Never commit `.env` or print 2FA secrets or backup codes.
- Tests must use an isolated SQLite `:memory:` DB - never the user's live MySQL.
- Clearly distinguish a completed change from an unverified claim. Report files changed, test commands, and exact output.
- Learn agent roles from `docs/AGENTS.md` and starter prompts from `docs/STARTER-PROMPTS.md`.
