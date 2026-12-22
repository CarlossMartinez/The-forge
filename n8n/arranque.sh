#!/bin/sh
# Prepara n8n antes de arrancarlo: guarda la conexión a la base de datos y,
# solo la primera vez, importa los workflows de ./workflows.
set -eu
umask 077

CRED=/tmp/credencial.json
node -e '
const e = process.env;
require("fs").writeFileSync(process.argv[1], JSON.stringify([{
  id: "forgePostgresRO", name: "The-Forge (solo lectura)", type: "postgres",
  data: { host: "db", port: 5432, database: e.FORGE_DB, user: "n8n_lectura", password: e.FORGE_DB_PASSWORD, ssl: "disable" }
}]));' "$CRED"
n8n import:credentials --input="$CRED"
rm -f "$CRED"

# Con la marca, los cambios que hagas en el editor no se pisan al reiniciar.
MARCA=/home/node/.n8n/.workflows-importados
if [ ! -f "$MARCA" ]; then
    n8n import:workflow --separate --input=/forge/workflows
    n8n publish:workflow --id=forgePanelAnalis
    touch "$MARCA"
fi

exec n8n start
