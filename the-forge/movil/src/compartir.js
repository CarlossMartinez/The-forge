import { limpia, VACIO } from './reglas/personaje.js';
import { MUNDO, mundoDe } from './mundo.js';
import { VERSION_MANUAL } from './reglas/manual.js';

/**
 * Un personaje compartido es una copia de ese momento: lleva dentro todo lo que hace falta y no apunta a ningún sitio.
 * El enlace y el QR lo llevan comprimido en la propia dirección, detrás de «#», así que ni siquiera pasa por el servidor
 * que aloja la aplicación.
 */

const FORMATO = 'the-forge/personajes';
const VERSION_FORMATO = 1;
const MAXIMO_TEXTO = 2_000_000;
const MAXIMO_PERSONAJES = 500;
export const MAXIMO_ARCHIVO = 20_000_000;
// Con más, el QR sale tan denso que muchos móviles no lo leen
export const MAXIMO_QR = 1300;

export class CopiaNoValida extends Error {}

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Solo lo que cambia respecto a un personaje vacío. Lo demás se vuelve a poner al leerlo
function copiaDe(p, { notas = false, textos = true } = {}) {
    // Los del otro apartado, en una copia de seguridad, van como están: aquí no se conoce su manual
    if (mundoDe(p.manual) !== MUNDO) return { ...p, id: undefined, detalles: { ...p.detalles, ...(notas ? {} : { notas: undefined }) } };
    const { personaje } = limpia(p);
    const { notas: privadas, ...historia } = personaje.detalles;
    personaje.detalles = { ...(textos ? historia : {}), ...(notas && privadas ? { notas: privadas } : {}) };
    if (!textos) personaje.description = null;
    return { ...Object.fromEntries(Object.entries(personaje).filter(([k, v]) => !igual(v, VACIO[k]))), manual: p.manual ?? VERSION_MANUAL };
}

// => { personaje, manual (la versión con la que se hizo), perdidos }, o { mundo } si es del otro apartado y hay que leerlo allí
function lee(copia) {
    if (!copia || typeof copia !== 'object' || !Array.isArray(copia.clases)) throw new CopiaNoValida('Aquí no hay ningún personaje de The Forge.');
    const manual = typeof copia.manual === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(copia.manual) ? copia.manual : null;
    if (mundoDe(manual) !== MUNDO) return { mundo: mundoDe(manual) };
    const { personaje, perdidos } = limpia({ ...VACIO, ...copia });
    if (!personaje.clases.length) throw new CopiaNoValida('La clase de este personaje no está en tu versión del manual. Actualiza la aplicación y vuelve a abrirlo.');
    return { personaje: { ...personaje, manual: VERSION_MANUAL }, manual, perdidos };
}

// Mayor que cero si a es más nueva que b
export function comparaVersiones(a, b) {
    const [x, y] = [a, b].map((v) => v.split('.').map(Number));
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

// ---------- Enlace y QR ----------

// En el enlace cada letra cuenta: las claves van con una y los enlaces al manual, sin nombres
const CLAVES = {
    name: 'n', description: 'd', level: 'l', experience: 'x', hp_max: 'h', hp_current: 'c', hp_temp: 't', alignment: 'a', image: 'i', race_id: 'r', subrace_id: 's',
    background_id: 'b', suma_origen: 'o', ac_manual: 'A', inspiracion: 'I', elecciones: 'e', detalles: 'D', monedas: 'm', estados: 'E', salvaciones_muerte: 'S',
    dados_golpe_gastados: 'g', recursos_gastados: 'R', espacios_gastados: 'G', stats: 'C', clases: 'k', items: 'O', spells: 'H', feats: 'f', passives: 'p', poder: 'P', manual: 'v',
};
const NOMBRES = Object.fromEntries(Object.entries(CLAVES).map(([nombre, letra]) => [letra, nombre]));
const FILAS = { clases: ['id', 'level', 'subclass_id'], items: ['id', 'quantity', 'is_equipped', 'is_attuned'], spells: ['id', 'is_prepared'] };

const compacta = (copia) => Object.fromEntries(Object.entries(copia).map(([k, v]) => [CLAVES[k], FILAS[k]
    ? v.map((fila) => FILAS[k].map((campo) => (typeof fila[campo] === 'boolean' ? Number(fila[campo]) : fila[campo])))
    : v]));

const expande = (corta) => Object.fromEntries(Object.entries(corta).filter(([letra]) => NOMBRES[letra]).map(([letra, v]) => {
    const campos = FILAS[NOMBRES[letra]];
    if (!campos || !Array.isArray(v)) return [NOMBRES[letra], v];
    return [NOMBRES[letra], v.filter(Array.isArray).map((fila) => Object.fromEntries(campos.map((campo, i) => [campo, campo.startsWith('is_') ? fila[i] === 1 : fila[i]])))];
}));

async function pasaPor(bytes, transforma, maximo = Infinity) {
    const partes = [];
    let total = 0;
    const lector = new Blob([bytes]).stream().pipeThrough(transforma).getReader();
    for (let { done, value } = await lector.read(); !done; { done, value } = await lector.read()) {
        total += value.length;
        // Unos pocos bytes pueden descomprimirse en gigas
        if (total > maximo) {
            await lector.cancel();
            throw new CopiaNoValida('El personaje es demasiado grande.');
        }
        partes.push(value);
    }
    return new Uint8Array(await new Blob(partes).arrayBuffer());
}

export async function codigoDe(p, opciones) {
    const texto = JSON.stringify(compacta(copiaDe(p, opciones)));
    const bytes = await pasaPor(new TextEncoder().encode(texto), new CompressionStream('deflate'));
    const base64 = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
    return `${VERSION_FORMATO}.${base64.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')}`;
}

export async function leeCodigo(codigo) {
    const [version, datos] = codigo.split('.');
    if (Number(version) > VERSION_FORMATO) throw new CopiaNoValida('Este enlace es de una versión más nueva de la aplicación. Actualízala y vuelve a abrirlo.');
    let corta;
    try {
        const bytes = Uint8Array.from(atob(datos.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
        corta = JSON.parse(new TextDecoder().decode(await pasaPor(bytes, new DecompressionStream('deflate'), MAXIMO_TEXTO)));
    } catch (e) {
        if (e instanceof CopiaNoValida) throw e;
        throw new CopiaNoValida('El enlace está incompleto o dañado. Pide que te lo envíen otra vez.');
    }
    return lee(expande(Object(corta)));
}

export const enlaceDe = (codigo) => `${window.location.href.split(/[?#]/)[0]}#/importar/${codigo}`;

// El código que hay en un enlace pegado, aunque venga con más texto alrededor
export const codigoEn = (texto) => /#\/importar\/(\d+\.[\w-]+)/.exec(texto)?.[1] ?? null;

// ---------- Archivo ----------

export const archivoDe = (personajes, opciones) => JSON.stringify({
    formato: FORMATO, version: VERSION_FORMATO, creado: new Date().toISOString(), personajes: personajes.map((p) => copiaDe(p, opciones)),
}, null, 1);

export function leeArchivo(texto) {
    let datos;
    try {
        datos = JSON.parse(texto);
    } catch {
        throw new CopiaNoValida('Este archivo no es una copia de The Forge.');
    }
    if (datos?.formato !== FORMATO || !Array.isArray(datos.personajes) || !datos.personajes.length) throw new CopiaNoValida('Este archivo no es una copia de The Forge.');
    if (datos.version > VERSION_FORMATO) throw new CopiaNoValida('Este archivo es de una versión más nueva de la aplicación. Actualízala y vuelve a abrirlo.');
    if (datos.personajes.length > MAXIMO_PERSONAJES) throw new CopiaNoValida(`El archivo tiene más de ${MAXIMO_PERSONAJES} personajes.`);
    return datos.personajes.map(lee);
}
