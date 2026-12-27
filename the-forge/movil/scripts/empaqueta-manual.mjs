/**
 * Crea los manuales cerrados de la aplicación móvil. El de D&D son las reglas básicas del servidor. El de Dragon Ball es lo que
 * dice su manual (movil/manual/dbdd) sobre esas mismas reglas, a las que él remite para todo lo demás.
 *   npm run manual                      dice qué versiones hay y si algo ha cambiado
 *   npm run manual -- dragonball 2.1.0  crea esa versión con las reglas actuales (o dnd 1.1.0)
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { EN_EL_MUNDO, subclasesDe, TITULOS } from '../manual/dbdd/clases.mjs';
import { CONJUROS, DE_OTROS_LIBROS, TECNICAS } from '../manual/dbdd/conjuros.mjs';
import { COMO_CORAZA, EQUIPO, MAGICOS, seQueda } from '../manual/dbdd/objetos.mjs';
import { ALMAS_Z, FACCIONES } from '../manual/dbdd/mundo.mjs';
import { DOTES, ORIGENES, TRASFONDOS } from '../manual/dbdd/origenes.mjs';
import { PODER, TRANSFORMACIONES } from '../manual/dbdd/poder.mjs';

const ORIGEN = new URL('../../../back-forge/public/Data/srd/srd_5e.json', import.meta.url);
// La web con base de datos lleva el mismo (DbddSeeder)
const EN_EL_SERVIDOR = { dragonball: new URL('../../../back-forge/public/Data/dbdd/dbdd.json', import.meta.url) };
const IDIOMAS = ['Común', 'Demoníaco', 'Tsundorano', 'Namekiano', 'Sadalano', 'Divino', 'Kai', 'Saiba', 'Tsufruiano', 'Yardrat'];

const SRD = JSON.parse(readFileSync(ORIGEN, 'utf8'));

// serie: por el primer número de la versión se sabe de qué manual es un personaje (movil/src/mundo.js)
const MANUALES = {
    dnd: { serie: 1, crea: ({ equivalencias: _, ...srd }) => srd },
    dragonball: { serie: 2, crea },
};

const [nombre, version] = process.argv.slice(2);
if (!nombre) {
    for (const n of Object.keys(MANUALES)) {
        const { actual, huella } = estado(n);
        console.log(`${n}: ${!actual ? 'todavía no hay.' : `${actual.version}, ${actual.huella === huella ? 'al día.' : 'las reglas han cambiado desde entonces.'}`}`);
    }
} else if (!MANUALES[nombre]) {
    falla(`Los manuales son ${Object.keys(MANUALES).join(' y ')}.`);
} else {
    const { actual, huella, contenido, destino } = estado(nombre);
    const { serie } = MANUALES[nombre];
    if (!new RegExp(`^${serie}\\.\\d+\\.\\d+$`).test(version)) falla(`La versión de ${nombre} tiene que ser como ${serie}.1.0.`);
    if (actual?.version === version && actual.huella !== huella) falla(`La versión ${version} ya existe con otro contenido. Usa un número mayor.`);
    if (actual && compara(version, actual.version) < 0) falla(`La versión tiene que ser mayor que ${actual.version}.`);
    // Una línea por elemento: así se ve en Git qué ha cambiado
    const lineas = Object.entries({ version, huella, ...contenido })
        .map(([k, v]) => `${JSON.stringify(k)}: ${Array.isArray(v) ? `[\n${v.map((e) => JSON.stringify(e)).join(',\n')}\n]` : JSON.stringify(v)}`);
    for (const d of [destino, EN_EL_SERVIDOR[nombre]].filter(Boolean)) writeFileSync(d, `{\n${lineas.join(',\n')}\n}\n`);
    console.log(`Manual ${version} de ${nombre} creado.`);
}

function estado(n) {
    const destino = new URL(`../manual/${n}.json`, import.meta.url);
    const contenido = MANUALES[n].crea(SRD);
    const huella = createHash('sha256').update(JSON.stringify(contenido)).digest('hex').slice(0, 16);
    return { destino, contenido, huella, actual: existsSync(destino) ? JSON.parse(readFileSync(destino, 'utf8')) : null };
}

function crea(srd) {
    const tituloDe = (clase) => TITULOS[clase]?.[0] ?? clase;
    const tecnicaDe = (conjuro) => TECNICAS[conjuro] ?? conjuro;
    // El nombre en inglés, para encontrarlo en el manual
    const conOriginal = ({ original, ...e }) => ({ ...e, description: original && original !== e.name ? `${e.description} En el manual: ${original}.` : e.description });

    // En los textos de las reglas básicas, los nombres nuevos de las clases, los conjuros y la moneda
    const palabras = [
        ...Object.keys(TITULOS).filter((c) => tituloDe(c) !== c).flatMap((c) => [[c, tituloDe(c)], [c.toLowerCase(), tituloDe(c).toLowerCase()]]),
        ...Object.keys(TECNICAS).filter((c) => c.includes(' ')).map((c) => [c.toLowerCase(), tecnicaDe(c).toLowerCase()]), ['druidas', 'cambiaformas'], ['po', 'zeni'],
    ];
    const adapta = (texto) => palabras.reduce((t, [de, a]) => t.replace(new RegExp(`(?<![\\p{L}\\d])${de}(?!\\p{L})`, 'gu'), a), texto);
    const adaptaTodo = (v) => (typeof v === 'string' ? adapta(v) : Array.isArray(v) ? v.map(adaptaTodo)
        : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, adaptaTodo(x)])) : v);

    const estilos = busca(busca(srd.clases, 'Guerrero').subclases, 'Campeón').modificadores.find((m) => m.clave === 'estilo');
    const subclases = subclasesDe(estilos);
    const clases = srd.clases.map(({ name, description, rasgos, modificadores, ...c }) => ({
        ...c, name: tituloDe(name), modificadores: adaptaTodo(modificadores), rasgos: adaptaTodo(rasgos),
        description: `${description} ${EN_EL_MUNDO[name]}${tituloDe(name) === name ? '' : ` En las reglas básicas: ${name.toLowerCase()}.`}`,
        // El manual no trae ninguna para estas clases y deja usar las de otros libros
        subclases: (subclases[name] ?? adaptaTodo(c.subclases)).map((s) => conOriginal({ ...s, conjuros: (s.conjuros ?? []).map(tecnicaDe) })),
    }));

    const conjuros = [
        ...CONJUROS.map((s) => conOriginal({ ...s, propio: true })), ...DE_OTROS_LIBROS.map(conOriginal),
        ...srd.conjuros.map((s) => ({ ...s, name: tecnicaDe(s.name), ...(TECNICAS[s.name] ? { propio: true } : {}), description: `${adapta(s.description)}${TECNICAS[s.name] ? ` En las reglas básicas: ${s.name.toLowerCase()}.` : ''}` })),
    ].map((s) => ({ ...s, clases: s.clases.map(tituloDe) }));

    const magicos = MAGICOS.map((o) => {
        if (!o.datos?.base) return o;
        const base = busca(srd.objetos, o.datos.base);
        return { ...o, weight: base.weight, datos: { ...base.datos, ...o.datos } };
    });
    const propios = [{ ...busca(srd.objetos, 'Coraza'), ...COMO_CORAZA }, ...EQUIPO, ...magicos].map((o) => ({ ...o, propio: true }));
    const objetos = [...srd.objetos.filter(seQueda), ...propios].map(conOriginal);

    return {
        manual: {
            manual_code: 'DBDD', name: 'Dragon Ball D&D Sourcebook: Remaster',
            description: `Adaptación al español, hecha por aficionados y sin ánimo de lucro, de Dragon Ball D&D Sourcebook: Remaster, de Cameron Schleicher, Austin Marschner y Hunter Smellie. Dragon Ball es de Akira Toriyama, Toei Animation, Fuji TV y Funimation. Lo que el manual deja a las reglas de D&D sale de las reglas básicas. ${srd.manual.description}`,
        },
        idiomas: IDIOMAS, clases, razas: ORIGENES.map((r) => conOriginal({ ...r, subrazas: r.subrazas.map(conOriginal) })), trasfondos: TRASFONDOS.map(conOriginal), dotes: DOTES.map(conOriginal),
        conjuros, objetos, poder: { ...PODER, umbrales: PODER.umbrales.map(conOriginal) }, transformaciones: TRANSFORMACIONES.map(conOriginal), facciones: [...FACCIONES, ALMAS_Z].map(conOriginal),
    };
}

function busca(lista, nombre) {
    return lista.find((e) => e.name === nombre) ?? falla(`No está «${nombre}» en las reglas básicas.`);
}

function compara(a, b) {
    const [x, y] = [a, b].map((v) => v.split('.').map(Number));
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

function falla(mensaje) {
    console.error(mensaje);
    process.exit(1);
}
