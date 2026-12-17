#!/usr/bin/env bash
set -e

mkdir -p storage/framework/{cache,sessions,testing,views} storage/logs bootstrap/cache
chmod -R ugo+rw storage bootstrap/cache
npm run build
php artisan optimize:clear
