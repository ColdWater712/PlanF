#!/bin/sh
set -e
cd /var/www/html

if [ "$DB_CONNECTION" = "sqlite" ] && [ -n "$DB_DATABASE" ] && [ ! -f "$DB_DATABASE" ]; then
  touch "$DB_DATABASE" && chown www-data:www-data "$DB_DATABASE"
fi

php artisan config:cache
php artisan migrate --force

if [ "$RUN_SEED" = "true" ]; then
  php artisan db:seed --force
fi

exec apache2-foreground
