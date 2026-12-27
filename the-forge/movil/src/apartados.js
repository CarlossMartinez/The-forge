import { conjurosDe, CLASES, DOTES, FACCIONES, IDIOMAS, OBJETOS, PODER, RASGOS, RAZAS, TRANSFORMACIONES, TRASFONDOS } from './reglas/manual.js';
import { clasesDe } from './reglas/poder.js';
import { CARACTERISTICAS } from './reglas/modificadores.js';
import { nivelDeConjuro, resumenDeConjuro } from '../../src/utiles.js';

/**
 * Los apartados para consultar el manual de Dragon Ball. Cada entrada: { id, name, detalle, description, partes, dentro }.
 * partes son [nombre, texto]; dentro, más entradas (los tipos de un origen, las subclases); propio, si no es de las reglas básicas.
 */
const RAREZAS = { Common: 'común', Uncommon: 'poco común', Rare: 'raro', 'Very Rare': 'muy raro', Legendary: 'legendario', Artifact: 'artefacto' };
const numero = (n) => n.toLocaleString('es-ES');

const rasgos = (e, conNivel) => e.rasgos.map(({ id, nivel }) => [`${RASGOS.get(id).name}${conNivel ? ` (nivel ${nivel})` : ''}`, RASGOS.get(id).description]);
const sencilla = ({ id, name, description }) => ({ id, name, description });
const equipoDe = ({ equipo, oro }) => ['Equipo inicial', `${Object.entries(equipo ?? {}).map(([nombre, n]) => (n > 1 ? `${nombre} ×${n}` : nombre)).join(', ')}${oro ? ` y ${oro} zeni` : ''}.`];

const transformacion = (t) => ({
    ...sencilla(t), detalle: t.para ? t.para.join(', ') : 'cualquier origen',
    partes: [
        ['Cómo es', `Arte de ${t.arte}. ${t.duracion}. Potencia ${t.potencia.map((c) => CARACTERISTICAS[c]).join(', ')}.${t.automatica ? ` Se conoce desde el nivel ${t.automatica}.` : ''}${t.acumulable ? ' Se puede usar con otra a la vez.' : ''}`],
        ...clasesDe(t).flatMap((c) => [
            [c.nombre, `${Array.isArray(c.coste) ? `De ${c.coste[0]} a ${c.coste[1]}` : c.coste} PB, prueba de estrés CD ${c.cd}, poder ×${numero(c.multiplicador)}${Array.isArray(c.coste) ? ' por punto' : ''}.`],
            ...c.propiedades,
        ]),
    ],
});

export const APARTADOS = [
    {
        clave: 'origenes', nombre: 'Orígenes', resumen: 'Saiyan, namekiano, majin…',
        entradas: () => [...RAZAS.values()].map((r) => ({ ...sencilla(r), partes: [...rasgos(r), equipoDe(r.datos)], dentro: r.subrazas.map((s) => ({ ...sencilla(s), partes: rasgos(s) })) })),
    },
    {
        clave: 'clases', nombre: 'Clases', resumen: 'Con sus subclases',
        entradas: () => [...CLASES.values()].map((c) => ({
            ...sencilla(c), detalle: `d${c.hit_die}`, partes: rasgos(c, true), dentro: c.subclases.map((s) => ({ ...sencilla(s), detalle: 'subclase', partes: rasgos(s, true) })),
        })),
    },
    { clave: 'transformaciones', nombre: 'Transformaciones', resumen: 'Super Saiyan, Kaio-ken…', entradas: () => [...TRANSFORMACIONES.values()].map(transformacion) },
    {
        clave: 'poder', nombre: 'Poder y artes', resumen: 'Puntos de Batalla, vuelo…',
        entradas: () => [
            ...PODER.artes.map((a) => ({ id: a.name, name: `Arte de ${a.name}`, detalle: `impulso de ${a.coste} PB`, description: a.description })),
            ...PODER.umbrales.map((u) => ({ id: u.name, name: u.name, detalle: `desde ${u.pb} PB`, description: u.description })),
            { id: 'rangos', name: 'Rangos de las artes', description: PODER.rangos.map(([letra, caras], i) => `Rango ${letra}: d${caras}, desde el nivel ${i * 4 + 1}.`).join('\n') },
            { id: 'nivel', name: 'Nivel de poder', description: '10 × puntos de golpe actuales × nivel × Puntos de Batalla máximos × el multiplicador de la transformación.' },
            { id: 'reglas', name: 'Cómo funcionan las transformaciones', description: PODER.reglas.join('\n\n') },
        ],
    },
    {
        clave: 'tecnicas', nombre: 'Técnicas y conjuros', resumen: 'Ráfagas, barreras…',
        entradas: () => conjurosDe({ desde: 0, nivel: 9 }).map((s) => ({
            ...sencilla(s), propio: s.propio, detalle: [nivelDeConjuro(s.level), s.school].join(' · '),
            partes: [
                ['Cómo se lanza', `${s.casting_time} · ${s.range} · ${s.components} · ${s.duration}`],
                ...(resumenDeConjuro(s.datos) ? [['Tirada', resumenDeConjuro(s.datos)]] : []),
                ...(s.clases.length ? [['Clases', s.clases.map((id) => CLASES.get(id).name).join(', ')]] : []),
            ],
        })),
        filtra: true,
    },
    {
        clave: 'objetos', nombre: 'Objetos', resumen: 'Senzu, rastreador, bolas…',
        entradas: () => [...OBJETOS.values()].map((o) => ({ ...sencilla(o), propio: o.propio, detalle: [o.type, RAREZAS[o.rarity], o.value != null && `${o.value} zeni`].filter(Boolean).join(' · ') })),
        filtra: true,
    },
    { clave: 'trasfondos', nombre: 'Trasfondos', resumen: 'Tu vida antes de la aventura', entradas: () => [...TRASFONDOS.values()].map((t) => ({ ...sencilla(t), partes: [...rasgos(t), equipoDe(t.datos)] })) },
    { clave: 'dotes', nombre: 'Dotes', resumen: 'Mejoras especiales', entradas: () => [...DOTES.values()].map(sencilla) },
    {
        clave: 'universo', nombre: 'Universo', resumen: 'Facciones, almas Z, idiomas',
        entradas: () => [
            ...FACCIONES.map((f) => ({ id: f.name, name: f.name, description: f.description, partes: f.rasgos })),
            { id: 'idiomas', name: 'Idiomas', description: `${IDIOMAS.join(', ')}.` },
        ],
    },
];
