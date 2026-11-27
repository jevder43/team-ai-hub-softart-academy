# Архитектура и проектна структура

## Поток на заявките

```text
Browser (localhost:8200)
   |
   +-- Next.js 15 pages & components (frontend/)
   |       |
   |       +-- /backend/api/* rewrite
   |                   |
   |                   v
   +------------- Nginx (backend:80) ---> PHP-FPM/Laravel 12
                                              |
                              +---------------+---------------+
                              |                               |
                         MySQL 8                         Redis 7
                     tools/users/reviews              sessions & cache
```

Browser -> Next.js през localhost:8200. Next rewrites проксират относителния префикс `/backend/` към Nginx. Laravel route definitions са в `backend/routes/web.php`, защото използват session cookies и CSRF middleware. Всяка защитена API операция изисква удостоверена сесия. Frontend извикванията се намират в `frontend/src/lib/aihub-api.ts`.

## Ключови класове

- `AuthController`, `TwoFactorController`: сесии, парола, TOTP challenge, recovery codes.
- `AiCatalogController`: проверка на видимостта, CRUD, валидация, филтри.
- `AiCategoryController`: създаване на категории, инвалидация на кеш.
- `AdminController`: модериране с audit trail; защита чрез `EnsureOwnerWithTwoFactor`.
- `AiToolReviewController`: оценка/коментар, уникален отзив на потребител, сървърни проверки.
- `AiToolPolicy`: view/update/delete права; допълнителни проверки за Owner + 2FA.
- `CatalogCache`: категории и роли 300 секунди, одобрен брой 120 секунди; `invalidate()` след промяна.
- `AuditService`: записи в `audit_logs`; `TotpService`: RFC 6238 TOTP и резервни кодове.

## База данни

- `users`: служители, роля, шифровани 2FA секрети и хеширани резервни кодове.
- `ai_tools`: предложения (статус, URL, трудност, автор, модератор, причина за отказ).
- `ai_categories`, `ai_audience_roles`: категории и ролеви етикети.
- `ai_category_ai_tool`, `ai_audience_role_ai_tool`: many-to-many връзки.
- `audit_logs`: кой, кога и какво действие е извършил.
- `ai_tool_reviews` **(Ден 10)**: външен ключ към инструмент и потребител, рейтинг 1-5, свободен коментар, уникална комбинация `(ai_tool_id,user_id)`.

Новата миграция е **additive**; не променя старите таблици и не изтрива потребителски записи. При изтриване на инструмент/потребител свързаните оценки се изтриват по FK cascade; одит журналът остава с идентификатор на инструмента.

## Основни API маршрути

| HTTP | Път | Назначение |
| --- | --- | --- |
| GET | `/api/status` | Health ответ |
| GET/POST | `/api/csrf`, `/api/login` | CSRF токен, вход |
| POST | `/api/two-factor/challenge` | Завършване на двуфакторен вход |
| GET/POST | `/api/me`, `/api/logout` | Текущ потребител / изход |
| POST | `/api/two-factor/setup`, `/confirm`, `/disable` | Настройка/премахване на 2FA |
| GET | `/api/catalog/options`, `/api/dashboard` | Метаданни и статистика |
| GET/POST | `/api/ai-tools` | Каталог / предложение |
| GET/PUT/DELETE | `/api/ai-tools/{id}` | Детайли / промяна / изтриване |
| GET/POST | `/api/ai-tools/{id}/reviews` | Списък / запис на оценка |
| DELETE | `/api/ai-tools/{id}/reviews/mine` | Изтриване на собствената оценка |
| GET/POST | `/api/admin/tools`, `/api/admin/tools/{id}/decision` | Модериране |
| GET | `/api/admin/activity` | Одит журнал |

API URL адресите горе са **Laravel пътища**; във frontend те се извикват през `/backend`.

## Разширяемост

Разделението UI / API / услуги позволява бъдещи модули: уведомления при одобрение, тагове, екипни колекции, вътрешни препоръки, история на версии, OpenAPI спецификация, CI/CD проверки. Всяко разширение трябва да използва отделна миграция и feature тестове, вместо да променя изпълнени миграции.
