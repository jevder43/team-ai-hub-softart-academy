#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

command -v docker >/dev/null || { echo 'Docker is required.'; exit 1; }
docker info >/dev/null 2>&1 || { echo 'Start Docker Desktop first.'; exit 1; }

if [ ! -f .env ]; then
  command -v openssl >/dev/null || { echo 'OpenSSL is needed once to generate local passwords.'; exit 1; }
  printf 'MYSQL_ROOT_PASSWORD=%s\nREDIS_PASSWORD=%s\n' "$(openssl rand -hex 24)" "$(openssl rand -hex 24)" > .env
  echo 'Created local Docker passwords in .env (do not commit).'
fi
if [ ! -f backend/.env ]; then cp backend/.env.example backend/.env; fi

docker compose up -d --build

echo 'Installing Laravel dependencies...'
docker compose exec -T php_fpm composer install --no-interaction --prefer-dist
if ! grep -q '^APP_KEY=base64:' backend/.env; then
  docker compose exec -T php_fpm php artisan key:generate --force
fi

echo 'Waiting for MySQL...'
ready=0
for n in $(seq 1 25); do
  if docker compose exec -T php_fpm php artisan migrate --force >/dev/null 2>&1; then ready=1;break;fi
  sleep 3
done
if [ "$ready" -ne 1 ]; then
  echo 'Migrations failed; check: docker compose logs mysql php_fpm'
  docker compose exec -T php_fpm php artisan migrate --force
  exit 1
fi
docker compose exec -T php_fpm php artisan db:seed --force

echo 'Ready: http://localhost:8200  | API: http://localhost:8201/api/status'
echo 'Demo Owner: ivan@admin.local / DemoOnly123! (local only)'
