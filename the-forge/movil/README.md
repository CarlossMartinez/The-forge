# The Forge en el móvil

El creador de personajes y la ficha, sin servidor propio. Tiene dos apartados con sus propios personajes: **D&D**, con las reglas básicas, y **Dragon Ball**, con *Dragon Ball D&D Sourcebook: Remaster*, que además se puede consultar. Se instala desde el navegador, funciona sin conexión y guarda los personajes en el propio móvil.

Con Firebase, además, quien quiera puede entrar con Google y tener los personajes en todos sus dispositivos. Está desactivado hasta que se rellena `movil/src/firebase-config.js`: los pasos están en [firebase/README.md](firebase/README.md).

## Publicarla gratis

**GitHub Pages** (ya preparado):

1. En GitHub, abre **Settings > Pages** y en **Source** elige **GitHub Actions**. Solo hace falta una vez.
2. Cada cambio de `the-forge` que llegue a `main` se publica solo. Para hacerlo a mano: **Actions > Aplicación móvil > Run workflow**.
3. Queda en `https://carlossmartinez.github.io/The-forge/`.

**Cloudflare Pages**, si la prefieres: conecta el repositorio y pon `the-forge` como carpeta raíz, `npm run build:movil` como comando y `dist-movil` como carpeta de salida.

Elige una dirección y no la cambies: los personajes se guardan para esa dirección, y los enlaces ya enviados apuntan a ella.

## Instalarla en el móvil

- **Android:** ábrela en Chrome y pulsa **Instalar**.
- **iPhone:** ábrela en Safari, toca **Compartir** y **Añadir a pantalla de inicio**. La aplicación instalada no ve los personajes guardados en Safari, así que instálala antes de crear ninguno.

## Compartir

Enlace, QR y archivo llevan una copia del personaje en ese momento. Lo que cambie después no pasa de uno a otro. Las notas de partida solo van si se marca la casilla. **Guardar copia**, en la pantalla de inicio, mete todos los personajes en un archivo, con sus notas.

## Trabajar en ella

Desde la carpeta `the-forge`:

| Comando | Qué hace |
| --- | --- |
| `npm run dev:movil` | La abre para desarrollar (sin modo sin conexión) |
| `npm run build:movil` y `npm run preview:movil` | La compila y la enseña como quedará publicada |
| `npm test` | Comprueba las reglas, las copias y el guardado en la cuenta |
| `npm run manual` | Dice qué versiones de los manuales lleva y si las reglas han cambiado |
| `npm run manual -- dnd 1.1.0` | Crea la versión 1.1.0 del manual de D&D con las reglas actuales del servidor |
| `npm run manual -- dragonball 2.1.0` | Lo mismo con el de Dragon Ball |

- Las pantallas son las de `the-forge/src`. `vite.movil.config.js` cambia solo los archivos que hablan con el servidor por los de `movil/src`.
- `movil/src/reglas` repite en JavaScript las cuentas de `back-forge` (`FichaCalculada`, `SubidaDeNivel`, `Dnd5e`, `TiradaDeConjuro` y `PoderDeBatalla`). **Si cambias una regla en el servidor, cámbiala también ahí** y vuelve a crear los personajes con los que se comparan: `php movil/scripts/fichas-del-servidor.php 12 5 > movil/tests/servidor.json` y `php movil/scripts/fichas-del-servidor.php 8 4 DBDD > movil/tests/servidor-dbdd.json`.
- Los manuales son `movil/manual/dnd.json` y `movil/manual/dragonball.json`. Están cerrados: no cambian hasta que creas otra versión. El de Dragon Ball sale de `movil/manual/dbdd` y, para lo que él deja a las reglas básicas, de las del servidor. Al crear otra versión se copia también en `back-forge/public/Data/dbdd/dbdd.json`, que es de donde lo carga la web con base de datos.
- Los manuales de D&D son los 1.x y los de Dragon Ball, los 2.x: por la versión con la que se hizo se sabe de qué apartado es un personaje (`movil/src/mundo.js`). El apartado se elige al arrancar.
- Cada cosa se reconoce por su nombre: si renombras algo, los personajes que ya lo tenían lo pierden.
- Los Puntos de Batalla, las artes y las transformaciones solo existen en Dragon Ball: `movil/src/reglas/poder.js` y `src/dragonball/Poder.jsx`, que comparten la web y la aplicación.
