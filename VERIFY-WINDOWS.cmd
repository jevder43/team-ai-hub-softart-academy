@echo off
cd /d "%~dp0"
echo [1/2] Laravel automated tests (isolated SQLite in memory)
docker compose exec -T php_fpm sh -lc "APP_ENV=testing DB_CONNECTION=sqlite DB_DATABASE=:memory: DB_URL= CACHE_STORE=array SESSION_DRIVER=array QUEUE_CONNECTION=sync php artisan test"
if errorlevel 1 echo Laravel tests need attention. Copy output into ChatGPT.
echo.
echo [2/2] Next.js production build
docker compose exec -T frontend npm run build
if errorlevel 1 echo Frontend build needs attention. Copy output into ChatGPT.
pause
