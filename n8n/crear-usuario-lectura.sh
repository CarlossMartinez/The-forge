#!/bin/sh
# Crea (o actualiza) el usuario de Postgres con el que n8n lee los datos.
# Solo puede hacer SELECT sobre las tablas de juego. No ve emails, tokens ni sesiones.
# Se ejecuta en cada "docker compose up", así que también repara los permisos
# después de un "php artisan migrate:fresh".
set -eu

echo "Esperando a que Laravel termine las migraciones..."
i=0
until [ "$(psql -tAc "SELECT to_regclass('public.character_clase') IS NOT NULL")" = "t" ]; do
    i=$((i + 1))
    if [ "$i" -ge 100 ]; then
        echo "Las tablas no existen todavía. Revisa: docker compose logs back-forge" >&2
        exit 1
    fi
    sleep 3
done

psql -v ON_ERROR_STOP=1 -v clave="$N8N_DB_PASSWORD" -v bd="$PGDATABASE" <<'SQL'
\set QUIET on
BEGIN;
SELECT 'CREATE ROLE n8n_lectura' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'n8n_lectura') \gexec
ALTER ROLE n8n_lectura LOGIN PASSWORD :'clave';
ALTER ROLE n8n_lectura SET default_transaction_read_only = on;
ALTER ROLE n8n_lectura SET statement_timeout = '30s';
GRANT CONNECT ON DATABASE :"bd" TO n8n_lectura;
GRANT USAGE ON SCHEMA public TO n8n_lectura;

-- Si añades una tabla nueva y quieres analizarla, ponla en esta lista.
GRANT SELECT ON
    manuals, backgrounds, proeficiencies, passives, feats, spells, items,
    clases, subclasses, races, subraces, stats, characters, folders,
    character_item, character_stat, character_feat, character_spell,
    character_proeficiencie, character_passive, character_clase, character_folder,
    spell_slots, clase_passive, clase_spell, clase_proeficiencie,
    race_passive, subrace_passive, subclass_passive, subclass_spell,
    background_proeficiencie
TO n8n_lectura;

-- De los usuarios, solo las columnas que no son sensibles.
GRANT SELECT (id, username, role_id, created_at, updated_at) ON users TO n8n_lectura;
GRANT SELECT (id, name) ON roles TO n8n_lectura;
COMMIT;
SQL
echo "Usuario n8n_lectura listo."
