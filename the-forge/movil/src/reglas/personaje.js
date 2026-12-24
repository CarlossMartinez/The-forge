import { competencia, escalon, nivelMaximoDeConjuro } from './dnd5e.js';
import { falla } from './errores.js';
import { espaciosDe, Ficha } from './ficha.js';
import {
    CLASES, CODIGO, CONJURO_POR_NOMBRE, CONJUROS, conjurosDe, daSiemprePreparados, DOTE_POR_NOMBRE, DOTES, MANUAL, OBJETOS, PODER, rasgosHasta, RASGOS, RAZAS, RENOMBRADOS, SUBRAZAS, TRASFONDOS, VERSION_MANUAL,
} from './manual.js';
import { CARACTERISTICAS } from './modificadores.js';
import { gruposDePoder, limpiaPoder, numerosDePoder, poderDe, SIN_PODER } from './poder.js';

/**
 * Lo que se guarda de un personaje: solo lo que no se puede calcular, con números que apuntan al manual.
 * Es también lo que viaja al compartirlo.
 */
export const VACIO = {
    name: '', description: null, level: 1, experience: 0, hp_max: 1, hp_current: 1, hp_temp: 0, alignment: 'Neutral', image: null,
    race_id: null, subrace_id: null, background_id: null, suma_origen: true, ac_manual: null, inspiracion: false,
    elecciones: {}, detalles: {}, monedas: {}, estados: { lista: [], agotamiento: 0 }, salvaciones_muerte: { exitos: 0, fallos: 0 },
    dados_golpe_gastados: {}, recursos_gastados: {}, espacios_gastados: {},
    stats: { STR: 10, DEX: 10, CON: 10, INT: 10, WIS: 10, CHA: 10 },
    clases: [], items: [], spells: [], feats: [], passives: [], poder: SIN_PODER,
};

const SIGLAS = Object.keys(CARACTERISTICAS);
// Las pantallas reconocen cada característica por cómo empieza su nombre, que en el servidor está en inglés
const EN_INGLES = { STR: 'Strength', DEX: 'Dexterity', CON: 'Constitution', INT: 'Intelligence', WIS: 'Wisdom', CHA: 'Charisma' };
export const siglasDeId = (id) => SIGLAS[id - 1];

// ---------- Comprobar lo que se guarda ----------

const LARGO_DETALLES = { almas: 1000, faccion: 1000, personalidad: 3000, ideales: 3000, vinculos: 3000, defectos: 3000, apariencia: 3000, historia: 20000, notas: 20000 };
const entero = (v, min, max, defecto) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(max, Math.max(min, Math.trunc(Number(v)))) : defecto);
const texto = (v, largo) => (typeof v === 'string' ? v.slice(0, largo) : '');
const lista = (v, maximo) => (Array.isArray(v) ? v.slice(0, maximo) : []);
const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const pares = (v, maximo, cada) => Object.fromEntries(Object.entries(objeto(v)).slice(0, maximo).map(cada).filter(Boolean));
const webSegura = (v) => (/^https:\/\//i.test(v) ? v : null);

/**
 * Deja solo lo que un personaje puede tener, con sus tipos y sus límites. Sirve para lo que llega de fuera, que puede
 * venir roto o hecho a mala idea. perdidos es cuántas cosas no están en este manual y se han quitado.
 */
export function limpia(crudo) {
    const p = actualiza(objeto(crudo));
    let perdidos = 0;
    const del = (mapa, id) => {
        if (id === null || id === undefined) return null;
        if (mapa.has(id)) return id;
        perdidos++;
        return null;
    };
    // Sin repetidos y solo lo que existe
    const enlaces = (v, mapa, maximo, extra) => [...new Map(lista(v, maximo).map(objeto).filter((e) => del(mapa, e.id) !== null).map((e) => [e.id, { id: e.id, ...extra(e) }])).values()];
    const ids = (v, mapa, maximo) => [...new Set(lista(v, maximo).filter((id) => del(mapa, id) !== null))];

    let quedan = 20;
    const clases = enlaces(p.clases, CLASES, CLASES.size, (c) => ({ level: entero(c.level, 1, 20, 1), subclass_id: c.subclass_id ?? null })).filter((c) => {
        const { subclases } = CLASES.get(c.id);
        c.subclass_id = del(new Map(subclases.map((s) => [s.id, s])), c.subclass_id);
        c.level = Math.min(c.level, quedan);
        quedan -= c.level;
        return c.level > 0;
    });
    const level = Math.max(1, 20 - quedan);
    const race_id = del(RAZAS, p.race_id);
    const subrace_id = del(SUBRAZAS, p.subrace_id);

    const personaje = {
        name: texto(p.name, 50).trim() || 'Sin nombre', description: texto(p.description, 1000) || null, level,
        experience: entero(p.experience, 0, 9999999, 0), hp_max: entero(p.hp_max, 1, 9999, 1), hp_current: entero(p.hp_current, 0, 9999, 1), hp_temp: entero(p.hp_temp, 0, 9999, 0),
        alignment: texto(p.alignment, 20) || 'Neutral', image: webSegura(texto(p.image, 255)),
        race_id, subrace_id: SUBRAZAS.get(subrace_id)?.race_id === race_id ? subrace_id : null, background_id: del(TRASFONDOS, p.background_id),
        suma_origen: p.suma_origen !== false, ac_manual: entero(p.ac_manual, 0, 50, null), inspiracion: p.inspiracion === true,
        elecciones: pares(p.elecciones, 60, ([k, v]) => k.length <= 100 && [k, lista(v, 20).filter((e) => typeof e === 'string' && e.length <= 100)]),
        detalles: Object.fromEntries(Object.entries(LARGO_DETALLES).map(([k, largo]) => [k, texto(objeto(p.detalles)[k], largo)]).filter(([, v]) => v)),
        monedas: Object.fromEntries(['pc', 'pp', 'pe', 'po', 'ppt'].map((k) => [k, entero(objeto(p.monedas)[k], 0, 9999999, 0)]).filter(([, v]) => v)),
        estados: { lista: [...new Set(lista(objeto(p.estados).lista, 20).filter((e) => typeof e === 'string').map((e) => e.slice(0, 30)))], agotamiento: entero(objeto(p.estados).agotamiento, 0, 6, 0) },
        salvaciones_muerte: { exitos: entero(objeto(p.salvaciones_muerte).exitos, 0, 3, 0), fallos: entero(objeto(p.salvaciones_muerte).fallos, 0, 3, 0) },
        dados_golpe_gastados: pares(p.dados_golpe_gastados, 20, ([k, v]) => CLASES.has(Number(k)) && [k, entero(v, 0, 20, 0)]),
        recursos_gastados: pares(p.recursos_gastados, 50, ([k, v]) => k.length <= 100 && [k, entero(v, 0, 1000, 0)]),
        espacios_gastados: pares(p.espacios_gastados, 9, ([k, v]) => /^[1-9]$/.test(k) && [k, entero(v, 0, 20, 0)]),
        stats: Object.fromEntries(SIGLAS.map((s) => [s, entero(objeto(p.stats)[s], 1, 30, 10)])),
        clases,
        items: enlaces(p.items, OBJETOS, 400, (o) => ({ quantity: entero(o.quantity, 1, 9999, 1), is_equipped: o.is_equipped === true, is_attuned: o.is_attuned === true })),
        spells: enlaces(p.spells, CONJUROS, 400, (s) => ({ is_prepared: s.is_prepared === true })),
        feats: ids(p.feats, DOTES, 100), passives: ids(p.passives, RASGOS, 200), poder: limpiaPoder(p.poder),
    };
    return { personaje, perdidos };
}

/**
 * Pasa a los nombres de este manual lo que se hizo con uno anterior. Lo que no ha cambiado de nombre se queda igual.
 */
export function actualiza(p) {
    const ahora = (tipo, id) => RENOMBRADOS[tipo].get(Number(id)) ?? id;
    const filas = (v, tipo) => (Array.isArray(v) ? v.map((e) => (e && typeof e === 'object' ? { ...e, id: ahora(tipo, e.id) } : e)) : v);
    // Todo el dinero, en la única moneda que hay
    const monedas = objeto(p.monedas);
    const zeni = Object.entries({ ppt: 10, po: 1, pe: 0.5, pp: 0.1, pc: 0.01 }).reduce((t, [m, vale]) => t + (Number(monedas[m]) || 0) * vale, 0);
    const claves = (v, cambia) => Object.fromEntries(Object.entries(objeto(v)).map(([k, e]) => [cambia(k), e]));
    return {
        ...p, clases: filas(p.clases, 'clase'), spells: filas(p.spells, 'conjuro'), passives: Array.isArray(p.passives) ? p.passives.map((id) => ahora('rasgo', id)) : p.passives, poder: p.poder ?? SIN_PODER,
        ...(PODER ? { monedas: { po: Math.round(zeni) } } : {}),
        dados_golpe_gastados: claves(p.dados_golpe_gastados, (k) => ahora('clase', k)),
        elecciones: claves(p.elecciones, (k) => k.replace(/^clase:(\d+)/, (_, id) => `clase:${ahora('clase', id)}`)),
    };
}

// ---------- Montar el personaje con lo que dice el manual ----------

const deManual = (mapa, enlaces) => enlaces.filter((e) => mapa.has(e.id)).map((e) => ({ ...mapa.get(e.id), ...e }));

// Con todo lo que necesita Ficha. Lo que ya no esté en el manual se salta
export function monta(p) {
    const pj = montaBase(p);
    const elegido = (clave, m, opciones) => [...new Set(p.elecciones[`${clave}:${m.clave}`] ?? [])].filter((n) => opciones.includes(n)).slice(0, m.cantidad);
    const origenes = [['raza', pj.race], ['subraza', pj.subrace]].filter(([, o]) => o).map(([tipo, o]) => [`${tipo}:${o.id}`, o.modificadores ?? [], p.level]);

    // La dote que da el origen
    for (const [clave, mods] of origenes) {
        for (const m of mods.filter((e) => e.que === 'dote')) {
            for (const dote of elegido(clave, m, m.opciones).map((n) => DOTE_POR_NOMBRE.get(n))) if (!pj.feats.includes(dote)) pj.feats.push(dote);
        }
    }

    pj.poder = numerosDePoder(p, origenes.flatMap(([clave, mods]) => mods.flatMap((m) => (m.tipo === 'arte' ? [m.objetivo] : m.que === 'arte' ? elegido(clave, m, m.opciones) : []))));
    pj.de_poder = gruposDePoder(pj.poder, p.level);

    // Los conjuros que dan el origen, la clase, una dote o el arte de Alma. No se guardan: salen de aquí
    const grupos = [
        ...origenes,
        ...pj.clases.flatMap(({ clase, subclase, level }) => [[`clase:${clase.id}`, clase.modificadores ?? [], level], [`subclase:${subclase?.id}`, subclase?.modificadores ?? [], level]]),
        ...pj.feats.map((d) => [`dote:${d.id}`, d.modificadores ?? [], p.level]),
        ...pj.de_poder.map(([clave, , mods]) => [clave, mods, p.level]),
    ];
    for (const [clave, mods, nivel] of grupos) {
        for (const m of mods) {
            if ((m.nivel ?? 1) > nivel) continue;
            const nombres = m.tipo === 'conjuro' ? [m.objetivo] : m.que === 'conjuro' ? elegido(clave, m, conjurosDe(m.de).map((s) => s.name)) : [];
            for (const conjuro of nombres.map((n) => CONJURO_POR_NOMBRE.get(n)).filter(Boolean)) {
                const ya = pj.spells.find((s) => s.id === conjuro.id);
                if (ya) ya.recupera ??= m.recupera;
                else pj.spells.push({ ...conjuro, is_prepared: true, dado: true, recupera: m.recupera, caracteristica: m.caracteristica });
            }
        }
    }
    pj.spells.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));
    return pj;
}

function montaBase(p) {
    return {
        ...p,
        race: RAZAS.get(p.race_id) ?? null, subrace: SUBRAZAS.get(p.subrace_id) ?? null, background: TRASFONDOS.get(p.background_id) ?? null,
        clases: p.clases.filter((c) => CLASES.has(c.id)).map((c) => {
            const clase = CLASES.get(c.id);
            return { clase, level: c.level, subclase: clase.subclases.find((s) => s.id === c.subclass_id) ?? null };
        }),
        stats: SIGLAS.map((siglas, i) => ({ id: i + 1, siglas, name: EN_INGLES[siglas], value: p.stats[siglas] })),
        items: deManual(OBJETOS, p.items),
        spells: deManual(CONJUROS, p.spells),
        feats: deManual(DOTES, p.feats.map((id) => ({ id }))),
        passives: deManual(RASGOS, p.passives.map((id) => ({ id }))),
    };
}

export const fichaDe = (p, opciones) => new Ficha(monta(p), opciones);

// El personaje como lo devuelve el servidor (CharacterResource.php): es lo que pintan las pantallas
export function paraPantalla(p) {
    const pj = monta(p);
    const { clases, stats, espacios_gastados, ...resto } = pj;
    delete resto.de_poder;
    const ficha = new Ficha(pj).datos();
    return {
        ...resto,
        poder: poderDe(pj, ficha),
        ficha,
        // Al cambiar de manual se puede perder un rasgo que daba puntos de golpe
        hp_current: Math.min(pj.hp_current, ficha.hp_max),
        proficiency_bonus: competencia(p.level),
        escalas: Object.assign({}, ...clases.map(({ clase, level }) => Object.fromEntries(
            Object.entries(clase.reglas.escalas).map(([k, tabla]) => [k, escalon(tabla, level, null)]).filter(([, v]) => v),
        ))),
        spell_slots: Object.entries(espaciosDe(pj)).map(([nivel, total]) => ({ spell_level: Number(nivel), total, used: espacios_gastados[nivel] ?? 0 })),
        manual_code: CODIGO, manuals: [MANUAL],
        subrace_name: pj.subrace?.name ?? null,
        subclass_name: clases.find((c) => c.subclase)?.subclase.name ?? null,
        clases: clases.map(({ clase, level }) => ({ id: clase.id, name: clase.name, hit_die: clase.hit_die, level })),
        stats: stats.map(({ id, value }) => ({ id, value })),
    };
}

// ---------- Cambios. Todos modifican el personaje que reciben ----------

/**
 * Hace un cambio que puede mover la Constitución y ajusta los PG de todos los niveles.
 */
export function conservandoPG(p, cambio) {
    const antes = fichaDe(p, { conObjetos: false });
    cambio();
    const despues = fichaDe(p, { conObjetos: false });
    const porConstitucion = (despues.mod('CON') - antes.mod('CON')) * p.level;
    const total = porConstitucion + (despues.hpPorNivel() - antes.hpPorNivel()) * p.level;
    p.hp_max = Math.max(1, p.hp_max + porConstitucion);
    p.hp_current = Math.min(Math.max(0, p.hp_current + total), p.hp_max + despues.hpPorNivel() * p.level);
}

// Rasgos que dan la raza, la subraza, las clases y las subclases con el nivel que tiene
export function rasgosQueLeTocan(p) {
    const { race, subrace, clases, level } = monta(p);
    return [...new Set([
        ...rasgosHasta(race, 1), ...rasgosHasta(subrace, level),
        ...clases.flatMap((c) => [...rasgosHasta(c.clase, c.level), ...rasgosHasta(c.subclase, c.level)]),
    ].map((r) => r.id))];
}

// Los PG de nivel 1 salen de la clase y de la Constitución con todos sus bonos
export function ponPGIniciales(p) {
    const ficha = fichaDe(p, { conObjetos: false });
    p.hp_max = Math.max(1, ficha.pj.clases[0].clase.hit_die + ficha.mod('CON'));
    p.hp_current = p.hp_max + ficha.hpPorNivel();
}

// Los conjuros que su subclase le da siempre preparados (dominio, juramento...) con el nivel que tiene
export function anadeConjurosDeSubclase(p) {
    for (const { clase, subclase, level } of monta(p).clases) {
        if (!daSiemprePreparados(clase, subclase)) continue;
        const maximo = nivelMaximoDeConjuro(clase.reglas.caster, level);
        for (const s of CONJUROS.values()) {
            if (s.level <= maximo && s.subclases.includes(subclase.id)) ponConjuro(p, s.id, true);
        }
    }
}

export function ponConjuro(p, id, is_prepared) {
    const ya = p.spells.find((s) => s.id === id);
    if (ya) ya.is_prepared = is_prepared;
    else p.spells.push({ id, is_prepared });
}

// Falla si alguna clase tiene preparados más conjuros de los que puede. Se llama con el cambio ya hecho
export function compruebaPreparados(p) {
    for (const c of fichaDe(p).datos().conjuros) {
        if (c.prepara && c.preparados > c.max_preparados) {
            falla(`Con ${c.clase} puedes tener ${c.max_preparados} conjuros preparados a la vez. Quita uno para preparar otro.`);
        }
    }
}

export const nuevo = (campos) => ({ ...structuredClone(VACIO), ...campos, manual: VERSION_MANUAL });
