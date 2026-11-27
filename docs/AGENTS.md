# AI агенти и начин на работа с тях

Това са **предложени роли за AI-подпомагана разработка**, а не постоянно стартирани процеси в проекта. Самият Team AI Hub не изисква фонов AI агент за работата на потребителите.

## Примерни агенти

| Агент | Обхват | Задължителна проверка |
| --- | --- | --- |
| Architect / Lead | Изисквания, схеми, API контракт | План преди промяна, ясно описание на trade-offs |
| Laravel Backend | Миграции, услуги, Policies, DTO/Requests | PSR-12, type hints, backward compatibility, PHPUnit |
| Next.js Frontend | React, CSS, TypeScript, UX | Responsive, a11y, error/loading states, TypeScript build |
| Security Reviewer | Auth, CSRF, XSS, RBAC, 2FA, секрети | Търси bypass; read-only докато няма одобрение |
| QA Agent | Feature/Unit тестове, edge cases | Изолирана тестова база, доклад PASS/FAIL |
| Documentation Agent | README, API, сценарии за демо | Проверка срещу реалния код и версии |

## Workflow

1. **Inspect:** AI първо прочита `README.md`, `CLAUDE.md`, route-овете, модели и UI компоненти. Не прави промени.
2. **Plan:** предлага малък план и списък от файлове/рискове, без да презаписва съществуващи данни.
3. **Implement:** една ограничена задача в отделна Git промяна. Всички миграции са additive.
4. **Review:** Security/QA агенти оценяват diff и покритието на тестовете.
5. **Verify:** изпълняват се Laravel тестове с SQLite в паметта и `npm run build`.
6. **Document:** обновяват се README и docs/ за всяка нова функция.

## Контрол върху агентите

- Агентите **нямат разрешение** да трият Docker volumes, да изпълняват `migrate:fresh`, да променят production конфигурации или да публикуват секрети.
- Не използвай `--dangerously-skip-permissions` в работещ проект.
- Изисквай обобщение на промените, команди, реално изпълнени тестове и известни ограничения.
- Няма гаранция, че различни агенти споделят един и същ контекст. `README`, `CLAUDE.md`, Git и конкретен task brief остават източникът на истина.

Използвай [STARTER-PROMPTS.md](STARTER-PROMPTS.md) за готови начални задания за Cursor и Claude Code.
