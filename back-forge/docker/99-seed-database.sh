#!/bin/sh
# Rellena la base de datos con los JSON de public/Data solo si aún está vacía.
# Se ejecuta tras las migraciones automáticas (AUTORUN_LARAVEL_MIGRATION).
cd /var/www/html || exit 1

ROLES=$(php -r 'require "vendor/autoload.php"; $app = require "bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); echo Illuminate\Support\Facades\DB::table("roles")->count();' 2>/dev/null)

if [ "$ROLES" = "0" ]; then
    echo "🌱 Base de datos vacía: ejecutando seeders..."
    php artisan db:seed --force
else
    echo "⏭️  Base de datos ya poblada (roles=$ROLES): se omiten los seeders."
fi
 