#!/usr/bin/env bash
set -e

composer install --no-interaction --prefer-dist
npm ci

if [ ! -f .env ]; then
  cp .env.example .env
  php artisan key:generate --no-interaction
fi

npm run build

mkdir -p storage/framework/{cache,sessions,testing,views} storage/logs bootstrap/cache
chmod -R ugo+rw storage bootstrap/cache
