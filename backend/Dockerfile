FROM php:8.4-apache

RUN apt-get update && apt-get install -y --no-install-recommends libzip-dev unzip ca-certificates \
 && docker-php-ext-install pdo_mysql zip opcache \
 && a2enmod rewrite headers \
 && rm -rf /var/lib/apt/lists/*

ENV PORT=10000 \
    APACHE_DOCUMENT_ROOT=/var/www/html/public

RUN sed -ri -e 's!/var/www/html!${APACHE_DOCUMENT_ROOT}!g' /etc/apache2/sites-available/*.conf \
 && sed -ri -e 's!/var/www/!${APACHE_DOCUMENT_ROOT}!g' /etc/apache2/apache2.conf /etc/apache2/conf-available/*.conf \
 && sed -ri -e 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf \
 && sed -ri -e 's/^Listen 80$/Listen ${PORT}/' /etc/apache2/ports.conf \
 && sed -ri -e 's/<VirtualHost \*:80>/<VirtualHost *:${PORT}>/' /etc/apache2/sites-available/000-default.conf \
 && echo "ServerName localhost" >> /etc/apache2/apache2.conf

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-scripts --no-autoloader --prefer-dist

COPY . .

RUN composer dump-autoload --optimize --no-dev \
 && php artisan package:discover --ansi \
 && sed -i 's/\r$//' docker/start.sh && chmod +x docker/start.sh \
 && chown -R www-data:www-data storage bootstrap/cache

EXPOSE 10000
CMD ["docker/start.sh"]
