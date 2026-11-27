# Frontend - Team AI Hub

Next.js 15, React 19, TypeScript. Стартира се чрез root Docker Compose като част от Team AI Hub на http://localhost:8200.

- Страници: `/login`, `/dashboard`, `/tools`, `/tools/new`, `/tools/[id]`, `/tools/[id]/edit`, `/profile`, `/admin`.
- API: `src/lib/aihub-api.ts` -> `/backend/api/*` -> Laravel/Nginx.
- UI: `src/components/aihub/*`.
- Проверка: `docker compose exec -T frontend npm run build`.

За всички инструкции виж [главния README](../README.md).
