#!/bin/sh
# Rellena la base de datos con los JSON de public/Data solo si aún está vacía.
# Se ejecuta tras las migraciones automáticas (AUTORUN_LARAVEL_MIGRATION).
# La imagen carga este script con "set -e": cualquier error sin controlar
# para el contenedor, así que los fallos se capturan y solo se avisan.
cd /var/www/html || exit 1

ROLES=$(php -r 'require "vendor/autoload.php"; $app = require "bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); echo Illuminate\Support\Facades\DB::table("roles")->count();' 2>/dev/null) || ROLES=""

if [ "$ROLES" = "0" ]; then
    echo "🌱 Base de datos vacía: ejecutando seeders..."
    php artisan db:seed --force || echo "⚠️  Los seeders han fallado. El contenedor arranca igualmente; revisa el log de arriba."
elif [ -z "$ROLES" ]; then
    echo "⚠️  No se pudo consultar la tabla roles: se omiten los seeders."
else
    echo "⏭️  Base de datos ya poblada (roles=$ROLES): se omiten los seeders."
    # Las reglas básicas llegaron después: una base ya poblada puede no tenerlas
    SRD=$(php -r 'require "vendor/autoload.php"; $app = require "bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); echo Illuminate\Support\Facades\DB::table("manuals")->where("manual_code", "SRD_5E")->count();' 2>/dev/null) || SRD=""
    if [ "$SRD" = "0" ]; then
        echo "📖 Añadiendo las reglas básicas (SRD 5.1)..."
        php artisan db:seed --class=SrdSeeder --force || echo "⚠️  No se pudieron añadir las reglas básicas."
    fi
fi
