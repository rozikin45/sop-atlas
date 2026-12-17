#!/usr/bin/env bash
set -e

mkdir -p storage/framework/{cache,sessions,testing,views} storage/logs bootstrap/cache
chmod -R ugo+rwX storage bootstrap/cache 2>/dev/null || true
rm -f public/hot

composer install --no-interaction --prefer-dist
npm ci

if [ ! -f .env ]; then
  cp .env.example .env
  php artisan key:generate --no-interaction
fi

npm run build
php artisan optimize:clear
