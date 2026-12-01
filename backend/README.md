# Backend - Team AI Hub

Laravel 12 API с cookie сесии и CSRF middleware. Услугата се казва `php_fpm` в Docker Compose.

- Route дефиниции: `routes/web.php`.
- Models/Policies/Controllers/Services: `app/`.
- Миграции и примерни данни: `database/`.
- Тестове: `tests/Feature`, `tests/Unit`.
- Оценки: `AiToolReviewController`. Тагове: `ToolTags`. Снимки: `AiToolScreenshotController` със защитено съхранение.

Прегледай [главния README](../README.md) и [архитектура](../docs/ARCHITECTURE.md). Използвай само изолирана SQLite база за `RefreshDatabase` тестове.
