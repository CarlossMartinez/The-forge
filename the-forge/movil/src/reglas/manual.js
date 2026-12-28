import dnd from '../../manual/dnd.json' with { type: 'json' };
import dragonball from '../../manual/dragonball.json' with { type: 'json' };
import { MUNDO } from '../mundo.js';

/**
 * Los manuales cerrados que lleva dentro la aplicación, uno por apartado. Se generan con «npm run manual» y no cambian hasta
 * que se vuelven a generar con otro número de versión. Todo lo demás usa solo el del apartado en el que se está.
 */
const datos = { dnd, dragonball }[MUNDO];
export const VERSION_MANUAL = datos.version;
export const VERSIONES = { dnd: dnd.version, dragonball: dragonball.version };
export const CODIGO = datos.manual.manual_code;
export const MANUAL = { manual_code: CODIGO, name: datos.manual.name, description: datos.manual.description };

/**
 * Cada cosa se identifica con un número que sale de su tipo y su nombre (FNV-1a de 32 bits). Así un personaje
 * compartido sigue valiendo aunque el manual de quien lo recibe tenga cosas nuevas o en otro orden.
 */
export function idDe(tipo, nombre) {
    let h = 0x811c9dc5;
    for (const byte of new TextEncoder().encode(`${tipo}:${nombre}`)) h = Math.imul(h ^ byte, 0x01000193) >>> 0;
    return h;
}

const reglasDe = (clase) => ({
    subclass_level: 3, asi_levels: [4, 8, 12, 16, 19], multiclass: [], spell_mode: 'prepared', cantrips: null, spells: null,
    escalas: {}, equipo: [], oro: null, caster: null, ...clase.progression,
});

const porId = (lista) => new Map(lista.map((e) => [e.id, e]));
const ordenada = (lista) => lista.toSorted((a, b) => a.name.localeCompare(b.name, 'es'));
const base = (tipo, e, extra = {}) => ({
    id: idDe(tipo, e.name), name: e.name, description: e.description, manual_code: CODIGO, modificadores: e.modificadores ?? null, ...(e.propio ? { propio: true } : {}), ...extra,
});

// Un rasgo con el mismo nombre en dos clases es el mismo, como en el servidor
export const RASGOS = new Map();
// Las clases dan [nivel, nombre, descripción]; las razas, [nombre, descripción]
const rasgosDe = (lista) => {
    const niveles = new Map();
    for (const rasgo of lista) {
        const [nivel, name, description] = typeof rasgo[0] === 'number' ? rasgo : [1, ...rasgo];
        const id = idDe('rasgo', name);
        RASGOS.set(id, { id, name, description, manual_code: CODIGO, modificadores: null });
        niveles.set(id, nivel);
    }
    return [...niveles].map(([id, nivel]) => ({ id, nivel }));
};

export const CONJUROS = porId(datos.conjuros.map(({ clases, ...c }) => base('conjuro', c, {
    level: c.level, school: c.school, casting_time: c.casting_time, duration: c.duration, range: c.range, components: c.components,
    datos: c.datos ?? null, clases: clases.map((n) => idDe('clase', n)),
    subclases: datos.clases.flatMap((k) => k.subclases).filter((s) => s.conjuros.includes(c.name)).map((s) => idDe('subclase', s.name)),
})));

export const CLASES = porId(ordenada(datos.clases.map((c) => base('clase', c, {
    hit_die: c.hit_die, spellcasting_ability: c.spellcasting_ability, reglas: reglasDe(c), rasgos: rasgosDe(c.rasgos),
    subclases: ordenada(c.subclases.map((s) => base('subclase', s, { clase_id: idDe('clase', c.name), rasgos: rasgosDe(s.rasgos) }))),
}))));

export const RAZAS = porId(ordenada(datos.razas.map((r) => base('raza', r, {
    datos: r.datos ?? null, rasgos: rasgosDe(r.rasgos),
    subrazas: ordenada(r.subrazas.map((s) => base('subraza', s, { race_id: idDe('raza', r.name), rasgos: rasgosDe(s.rasgos) }))),
}))));
export const SUBRAZAS = porId([...RAZAS.values()].flatMap((r) => r.subrazas));

export const TRASFONDOS = porId(ordenada(datos.trasfondos.map((t) => base('trasfondo', t, { datos: { equipo: t.equipo, oro: t.oro }, rasgos: rasgosDe(t.rasgos ?? []) }))));
export const DOTES = porId(ordenada(datos.dotes.map((d) => base('dote', d, { requisito: d.requisito ?? null }))));
export const OBJETOS = porId(ordenada(datos.objetos.map((o) => base('objeto', o, {
    type: o.type, rarity: o.rarity, weight: o.weight, value: o.value, datos: o.datos && Object.keys(o.datos).length ? o.datos : null,
}))));

// Lo propio de Dragon Ball: Puntos de Batalla, artes y transformaciones
export const PODER = datos.poder ?? null;
export const TRANSFORMACIONES = porId((datos.transformaciones ?? []).map((t) => ({ ...t, id: idDe('transformacion', t.name) })));
export const IDIOMAS = datos.idiomas ?? null;
export const FACCIONES = datos.facciones ?? [];

// Los conjuros y las dotes que da un rasgo se eligen por su nombre
const porNombre = (mapa) => new Map([...mapa.values()].map((e) => [e.name, e]));
export const CONJURO_POR_NOMBRE = porNombre(CONJUROS);
export const DOTE_POR_NOMBRE = porNombre(DOTES);

// de: { clase, escuelas, desde, nivel }. Sin «desde», solo los de ese nivel
export const conjurosDe = ({ clase, escuelas, nivel, desde = nivel }) => [...CONJUROS.values()]
    .filter((s) => s.level >= desde && s.level <= nivel && (!clase || s.clases.includes(idDe('clase', clase))) && (!escuelas || escuelas.includes(s.school)))
    .toSorted((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));

// Los rasgos de una clase, raza... que se tienen con ese nivel
export const rasgosHasta = (origen, nivel) => (origen?.rasgos ?? []).filter((r) => r.nivel <= nivel).map((r) => ({ ...RASGOS.get(r.id), nivel: r.nivel }));
// Dominios, juramentos y círculos. En las que conocen conjuros o tienen libro, la subclase solo amplía la lista
export const daSiemprePreparados = (clase, subclase) => Boolean(subclase && clase.reglas.caster && clase.reglas.spell_mode === 'prepared');
