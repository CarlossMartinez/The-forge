# Etapa 1: compila los assets de Vite que usan las vistas Blade (@vite)
FROM node:22-alpine AS assets
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY vite.config.js tailwind.config.js postcss.config.js ./
COPY resources ./resources
RUN npm run build

# Etapa 2: PHP 8.3 + nginx
FROM serversideup/php:8.3-fpm-nginx

WORKDIR /var/www/html

# Primero solo las dependencias, para que Docker reutilice esta capa
# mientras composer.json y composer.lock no cambien
COPY --chown=www-data:www-data composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --prefer-dist --no-scripts --no-autoloader

COPY --chown=www-data:www-data . .
RUN composer dump-autoload --optimize --no-dev

COPY --chown=www-data:www-data --from=assets /app/public/build ./public/build

COPY --chmod=755 docker/99-seed-database.sh /etc/entrypoint.d/99-seed-database.sh
