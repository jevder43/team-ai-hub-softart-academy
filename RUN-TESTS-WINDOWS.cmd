@echo off
cd /d "%~dp0"
echo Running Laravel tests in an isolated SQLite in-memory database...
docker compose exec -T php_fpm sh -lc "APP_ENV=testing DB_CONNECTION=sqlite DB_DATABASE=:memory: DB_URL= CACHE_STORE=array SESSION_DRIVER=array QUEUE_CONNECTION=sync php artisan test"
if errorlevel 1 (
  echo Laravel tests FAILED. Copy the output into ChatGPT.
) else (
  echo Laravel tests PASSED.
)
pause
