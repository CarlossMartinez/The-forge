/**
 * Copia las reglas básicas del servidor al manual cerrado de la aplicación móvil:
 *   npm run manual            dice qué versión hay y si el servidor ha cambiado
 *   npm run manual -- 1.1.0   crea esa versión con las reglas actuales
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const ORIGEN = new URL('../../../back-forge/public/Data/srd/srd_5e.json', import.meta.url);
const DESTINO = new URL('../manual/manual.json', import.meta.url);

const contenido = JSON.parse(readFileSync(ORIGEN, 'utf8'));
// Solo sirven para el manual de ejemplo en inglés del servidor
delete contenido.equivalencias;
const huella = createHash('sha256').update(JSON.stringify(contenido)).digest('hex').slice(0, 16);
const actual = existsSync(DESTINO) ? JSON.parse(readFileSync(DESTINO, 'utf8')) : null;
const version = process.argv[2];

if (!version) {
    console.log(!actual ? 'Todavía no hay manual.' : `Manual ${actual.version}: ${actual.huella === huella ? 'al día con el servidor.' : 'las reglas del servidor han cambiado desde entonces.'}`);
} else if (!/^\d+\.\d+\.\d+$/.test(version)) {
    falla('La versión tiene que ser como 1.1.0.');
} else if (actual?.version === version && actual.huella !== huella) {
    falla(`La versión ${version} ya existe con otro contenido. Usa un número mayor.`);
} else if (actual && compara(version, actual.version) < 0) {
    falla(`La versión tiene que ser mayor que ${actual.version}.`);
} else {
    // Una línea por elemento: así se ve en Git qué ha cambiado
    const lineas = Object.entries({ version, huella, ...contenido })
        .map(([k, v]) => `${JSON.stringify(k)}: ${Array.isArray(v) ? `[\n${v.map((e) => JSON.stringify(e)).join(',\n')}\n]` : JSON.stringify(v)}`);
    writeFileSync(DESTINO, `{\n${lineas.join(',\n')}\n}\n`);
    console.log(`Manual ${version} creado.`);
}

function compara(a, b) {
    const [x, y] = [a, b].map((v) => v.split('.').map(Number));
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

function falla(mensaje) {
    console.error(mensaje);
    process.exit(1);
}
