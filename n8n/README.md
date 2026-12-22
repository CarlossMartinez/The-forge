# n8n: análisis de los datos de The-Forge

n8n se conecta a la base de datos del proyecto y muestra un panel con las clases, razas,
características, objetos y hechizos más usados, y los personajes con datos que no cuadran.

## Arrancar

1. El archivo `.env` de la raíz necesita una contraseña para el usuario de lectura:

   ```env
   N8N_DB_PASSWORD=pon_aqui_una_contraseña_larga
   ```

2. Desde la raíz del proyecto:

   ```bash
   docker compose up -d
   ```

3. Abre http://localhost:5678 y crea tu cuenta de n8n (se guarda solo en tu ordenador).

El panel está en http://localhost:5678/webhook/panel

## Archivos

| Archivo                          | Para qué sirve                                                        |
| -------------------------------- | --------------------------------------------------------------------- |
| `crear-usuario-lectura.sh`       | Crea en Postgres el usuario `n8n_lectura`, que solo puede leer         |
| `arranque.sh`                    | Guarda la conexión en n8n e importa los workflows la primera vez       |
| `workflows/panel-analisis.json`  | El workflow del panel                                                  |

## Ten en cuenta

- `n8n_lectura` no puede modificar nada ni leer emails, tokens o sesiones.
- Si creas una tabla nueva y quieres analizarla, añádela a la lista de `crear-usuario-lectura.sh`
  y ejecuta `docker compose up -d`.
- Después de `php artisan migrate:fresh`, ejecuta `docker compose up -d` para recuperar los permisos.
- Lo que edites en n8n se guarda en el volumen `n8n_data`, no en `workflows/`. Para guardarlo en Git,
  usa "Download" en el menú del workflow y sustituye el JSON.
- El panel no pide contraseña. Por eso el puerto 5678 solo se abre en este ordenador.
