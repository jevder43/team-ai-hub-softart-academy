# Тестов план за Ден 10

## Автоматизирани тестове

**Не използвай работещата MySQL база за RefreshDatabase тестове.** В CMD от проекта:

```cmd
docker compose exec -T php_fpm sh -lc "APP_ENV=testing DB_CONNECTION=sqlite DB_DATABASE=:memory: DB_URL= CACHE_STORE=array SESSION_DRIVER=array QUEUE_CONNECTION=sync php artisan test"
```

Допълнително:

```cmd
docker compose exec -T frontend npm run build
docker compose exec -T php_fpm php artisan migrate:status
docker compose ps
```

Тестовете за Ден 10 са в `backend/tests/Feature/AiToolReviewsTest.php` и `backend/tests/Feature/CatalogCacheTest.php`. Те проверяват кеширане и инвалидиране, както и анонимен достъп, ограничение на рейтинг 1-5, create/update, забрана за неодобрени инструменти, собственост и изтриване, запис в одит лога.

## Ръчни acceptance проверки

- [ ] Owner влиза след парола + TOTP challenge.
- [ ] Frontend/QA не може да модерира чрез директен API или `/admin`.
- [ ] Добавен инструмент започва като `pending`, невидим е за останалите потребители.
- [ ] Owner го одобрява и той влиза в общия каталог.
- [ ] Редакцията на инструмент го връща за одобрение.
- [ ] Филтрите по категория/роля/статус работят.
- [ ] На одобрен инструмент се вижда нов бутон „Оценки и коментари“.
- [ ] Добави оценка 5/5, промени я на 3/5 и провери, че броят остава 1.
- [ ] Изтрий собствения отзив, броят става 0.
- [ ] Опитай коментар за `pending` инструмент - backend връща отказ.
- [ ] Виж `review.saved` и `review.deleted` в одит лога на Owner.
- [ ] Проверка на мобилен изглед, контраст, клавиатура и празни/грешни състояния.
- [ ] Дори след `docker compose stop` / `up -d` съществуващите инструменти и 2FA са запазени.

## Отчет на проверките

| Проверка | Статус |
| --- | --- |
| Ден 6-9, реално изпълнение при потребителя | 10/10 PASS, 35 assertions (преди Ден 10) |
| Ден 10, нови backend тестове | За изпълнение след инсталация |
| Ден 10, Next.js build | За изпълнение след инсталация |
| Ден 10, ръчно оценяване | За изпълнение след инсталация |

Избягвай да маркираш проверки като PASS без реален резултат.
