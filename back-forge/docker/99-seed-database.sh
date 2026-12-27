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
    # Estos manuales llegaron después: una base ya poblada puede no tenerlos
    anade_si_falta() {
        HAY=$(CODIGO="$1" php -r 'require "vendor/autoload.php"; $app = require "bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); echo Illuminate\Support\Facades\DB::table("manuals")->where("manual_code", getenv("CODIGO"))->count();' 2>/dev/null) || HAY=""
        if [ "$HAY" = "0" ]; then
            echo "📖 Añadiendo $3..."
            php artisan db:seed --class="$2" --force || echo "⚠️  No se pudo añadir $3."
        fi
    }
    anade_si_falta SRD_5E SrdSeeder "las reglas básicas (SRD 5.1)"
    anade_si_falta DBDD DbddSeeder "el manual de Dragon Ball"
fi
