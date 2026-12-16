FROM serversideup/php:8.3-fpm-nginx

WORKDIR /var/www/html
COPY --chown=www-data:www-data . .
RUN composer install --no-dev --optimize-autoloader --no-interaction

COPY --chmod=755 docker/99-seed-database.sh /etc/entrypoint.d/99-seed-database.sh
