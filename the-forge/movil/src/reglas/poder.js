import { entre, escalon, suma } from './dnd5e.js';
import { falla } from './errores.js';
import { Ficha } from './ficha.js';
import { CONJUROS, PODER, TRANSFORMACIONES } from './manual.js';

/**
 * Puntos de Batalla (PB), artes y transformaciones del manual de Dragon Ball. Es la misma lógica que
 * back-forge/app/Services/PoderDeBatalla.php: si cambia una, hay que cambiar la otra.
 * Con otro manual, PODER es null y nada de esto cuenta.
 */

/**
 * Lo que se guarda. pb: los de entrenamiento. artes: rangos de más o de menos sobre los del nivel. alma: conjuros del arte
 * de Alma. aprendidas: [{ id, nivel }], hasta qué clase domina. activas: [{ id, nivel, pb }]. usadas: las que no se repiten
 * hasta un descanso largo. nivel_manual: nivel de poder puesto a mano, o null si se calcula.
 */
export const SIN_PODER = { pb: 1, gastados: 0, artes: {}, alma: [], aprendidas: [], activas: [], usadas: [], nivel_manual: null };

const PB_MAXIMO = 999;
const NIVEL_DE_PODER_MAXIMO = 999_999_999_999;
const dado = (caras) => Math.floor(Math.random() * caras) + 1;
const limita = (v, min, max, defecto) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : defecto);
const unaDeCada = (filas) => [...new Map(filas.map((f) => [f.id, f])).values()];

export function limpiaPoder(crudo) {
    const p = crudo && typeof crudo === 'object' ? crudo : {};
    const filas = (v) => unaDeCada((Array.isArray(v) ? v : []).filter((t) => TRANSFORMACIONES.get(t?.id)?.clases.some((c) => c.nivel === t.nivel)));
    const ids = (v, mapa) => [...new Set((Array.isArray(v) ? v : []).filter((id) => mapa.has(id)))];
    return {
        pb: limita(p.pb, 1, PB_MAXIMO, 1), gastados: limita(p.gastados, 0, PB_MAXIMO + 6, 0),
        artes: Object.fromEntries((PODER?.artes ?? []).map(({ name }) => [name, limita(p.artes?.[name], -4, 4, 0)]).filter(([, v]) => v)),
        alma: ids(p.alma, CONJUROS).filter((id) => CONJUROS.get(id).level > 0).slice(0, 6),
        aprendidas: filas(p.aprendidas).map(({ id, nivel }) => ({ id, nivel })),
        activas: filas(p.activas).map(({ id, nivel, pb }) => ({ id, nivel, pb: limita(pb, 0, 100, 0) })),
        usadas: ids(p.usadas, TRANSFORMACIONES), nivel_manual: limita(p.nivel_manual, 0, NIVEL_DE_PODER_MAXIMO, null),
    };
}

// Rango de cada arte, puntos y lo que está activo. deOrigen: el arte que sube un rango por el origen
export function numerosDePoder(p, deOrigen) {
    if (!PODER) return null;
    const { poder } = p;
    const porNivel = entre(p.level - 1, 4);
    const artes = PODER.artes.map((a) => {
        const rango = Math.min(PODER.rangos.length - 1, Math.max(0, porNivel + (deOrigen.includes(a.name) ? 1 : 0) + (poder.artes[a.name] ?? 0)));
        const [letra, caras] = PODER.rangos[rango];
        return { ...a, rango: letra, caras, sube: rango < PODER.rangos.length - 1, baja: rango > 0 };
    });
    const extra = caras(artes, 'Energía') / 2;
    const maximo = poder.pb + extra;
    return {
        ...poder, extra, maximo, gastados: Math.min(poder.gastados, maximo), artes,
        rasgos: PODER.umbrales.map((u) => ({ ...u, tiene: maximo >= u.pb })),
        activas: poder.activas.map(({ id, nivel, pb }) => ({ ...TRANSFORMACIONES.get(id), clases: clasesDe(TRANSFORMACIONES.get(id)), nivel, pb })),
    };
}

const caras = (artes, nombre) => artes.find((a) => a.name === nombre).caras;

// Los modificadores que añade: [clave, nombre, modificadores, nivel], como los grupos de Ficha
export function gruposDePoder(poder, nivel) {
    if (!poder) return [];
    return [
        ...poder.rasgos.filter((r) => r.tiene).map((r) => [`poder:${r.pb}`, r.name, [...(r.modificadores ?? []), ...(r.conjuros ?? []).map((objetivo) => ({ tipo: 'conjuro', objetivo }))], nivel]),
        ['poder:alma', 'Arte de Alma', poder.alma.slice(0, caras(poder.artes, 'Alma') / 2).map((id) => ({ tipo: 'conjuro', objetivo: CONJUROS.get(id).name, recupera: 'largo' })), nivel],
        ...poder.activas.map((t) => [`transformacion:${t.id}`, t.name, t.clases.filter((c) => c.nivel <= t.nivel).flatMap((c) => c.modificadores ?? []), nivel]),
    ];
}

// Con cada Class-Up activa, +1 a las pruebas de las características potenciadas. Cambia los números de la ficha
function potencia(poder, ficha) {
    const extra = (siglas) => suma(poder.activas.filter((t) => t.potencia.includes(siglas)).map((t) => clasesHasta(t, t.nivel).length));
    for (const [siglas, c] of Object.entries(ficha.caracteristicas)) if (extra(siglas)) c.prueba = c.mod + extra(siglas);
    for (const h of Object.values(ficha.habilidades)) h.bono += extra(h.caracteristica);
    ficha.iniciativa += extra('DEX');
    ficha.percepcion_pasiva += extra('WIS');
}

const clasesHasta = (t, nivel) => t.clases.filter((c) => c.nivel <= nivel);
const costeDe = (t, nivel, puntos) => suma(clasesHasta(t, nivel).map((c) => (Array.isArray(c.pb) ? puntos : c.pb)));
// Con su nombre y lo que cuestan: cada una suma lo de las anteriores
export const clasesDe = (t) => t.clases.map((c) => ({
    ...c, nombre: ['Class-Up', 'Super Class-Up', 'Ultimate Class-Up'][c.nivel - 1], coste: Array.isArray(c.pb) ? c.pb : costeDe(t, c.nivel),
}));
const suyas = (t, pj) => !t.para || t.para.some((o) => [pj.race?.name, pj.subrace?.name].includes(o));
const dominada = (t, pj) => (t.automatica && pj.level >= t.automatica ? t.clases[0].nivel : 0);
const nivelDominado = (t, pj) => Math.max(dominada(t, pj), pj.poder.aprendidas.find((a) => a.id === t.id)?.nivel ?? 0);

// Lo que pinta la pestaña de poder
export function poderDe(pj, ficha) {
    const { poder } = pj;
    if (!poder) return null;
    potencia(poder, ficha);
    const multiplicador = poder.activas.reduce((total, t) => {
        const c = t.clases.find((e) => e.nivel === t.nivel);
        return total * (Array.isArray(c.pb) ? c.multiplicador * t.pb : c.multiplicador);
    }, 1);
    return {
        ...poder, alma: poder.alma.map((id) => CONJUROS.get(id)).map(({ id, name, level }) => ({ id, name, level })), quedan: poder.maximo - poder.gastados, multiplicador,
        nivel_de_poder: poder.nivel_manual ?? 10 * pj.hp_current * pj.level * poder.maximo * multiplicador,
        vuelo: escalon({ 0: 0, 10: 10, 25: 20, 50: 30 }, poder.maximo),
        detectar: 120 + 10 * caras(poder.artes, 'Foco'),
        // Cuántos conjuros da el arte de Alma y hasta qué nivel, como un lanzador de su nivel
        max_alma: caras(poder.artes, 'Alma') / 2, nivel_alma: Math.min(9, entre(pj.level + 1, 2)),
        transformaciones: [...TRANSFORMACIONES.values()].filter((t) => suyas(t, pj)).map((t) => {
            const nivel = nivelDominado(t, pj);
            return {
                ...t, dominada: nivel, fija: dominada(t, pj), usada: poder.usadas.includes(t.id), activa: poder.activas.find((a) => a.id === t.id)?.nivel ?? 0,
                clases: clasesDe(t),
                cd: 8 + ficha.competencia + caras(poder.artes, t.arte) / 2,
            };
        }),
        reglas: PODER.reglas,
    };
}

// ---------- Cambios. Modifican p; pj es el mismo personaje ya montado ----------

function gasta(p, pj, puntos) {
    const quedan = pj.poder.maximo - pj.poder.gastados;
    if (puntos > quedan) falla(`No te quedan Puntos de Batalla: hacen falta ${puntos} y tienes ${quedan}.`);
    p.poder.gastados = Math.max(0, pj.poder.gastados + puntos);
}

const ACCIONES = {
    // puntos negativos los devuelve
    gasta: (p, pj, { puntos }) => gasta(p, pj, puntos),
    entrena(p, pj, { puntos }) {
        p.poder.pb = limita(p.poder.pb + puntos, 1, PB_MAXIMO, 1);
    },
    // null: vuelve a calcularse
    nivel(p, pj, { valor }) {
        p.poder.nivel_manual = valor === null ? null : limita(valor, 0, NIVEL_DE_PODER_MAXIMO, null);
    },
    arte(p, pj, { arte, cambio }) {
        const a = pj.poder.artes.find((e) => e.name === arte);
        if (cambio > 0 ? a.sube : a.baja) p.poder.artes = { ...p.poder.artes, [arte]: (p.poder.artes[arte] ?? 0) + cambio };
    },
    alma(p, pj, { conjuro, quita }) {
        const s = CONJUROS.get(conjuro);
        if (quita) p.poder.alma = p.poder.alma.filter((id) => id !== conjuro);
        else if (!s?.level) falla('Con el arte de Alma se aprenden conjuros de nivel 1 o más.');
        else if (p.poder.alma.includes(conjuro)) falla('Ya conoces ese conjuro.');
        else if (p.poder.alma.length >= caras(pj.poder.artes, 'Alma') / 2) falla('Ya conoces todos los conjuros que da tu arte de Alma.');
        else if (s.level > entre(pj.level + 1, 2)) falla('Ese conjuro es de un nivel demasiado alto para ti.');
        else p.poder.alma = [...p.poder.alma, conjuro];
    },
    // nivel 0 la olvida
    aprende(p, pj, { id, nivel }) {
        const t = TRANSFORMACIONES.get(id);
        if (!t || !suyas(t, pj)) falla('Tu origen no puede aprender esta transformación.');
        p.poder.aprendidas = [...p.poder.aprendidas.filter((a) => a.id !== id), ...(nivel ? [{ id, nivel }] : [])];
    },
    transforma(p, pj, { id, nivel, puntos = 0 }) {
        const t = TRANSFORMACIONES.get(id);
        const clase = t?.clases.find((c) => c.nivel === nivel);
        if (!clase || !suyas(t, pj) || nivel > nivelDominado(t, pj)) falla('Todavía no dominas esta transformación.');
        if (pj.poder.usadas.includes(id)) falla(`No puedes repetir ${t.name} hasta un descanso largo.`);
        if (Array.isArray(clase.pb) && !(puntos >= clase.pb[0] && puntos <= clase.pb[1])) falla(`Elige entre ${clase.pb[0]} y ${clase.pb[1]} Puntos de Batalla.`);
        // Dos a la vez, solo si una de ellas se puede acumular
        const otras = pj.poder.activas.filter((a) => a.id !== id);
        if (otras.length < pj.poder.activas.length) falla(`Ya estás en ${t.name}.`);
        if (otras.filter((a) => !a.acumulable).length + (t.acumulable ? 0 : 1) > 1) falla(`Deja antes ${otras.find((a) => !a.acumulable).name}: no se pueden usar a la vez.`);
        const pb = costeDe(t, nivel, puntos);
        gasta(p, pj, pb);
        p.poder.activas = [...p.poder.activas, { id, nivel, pb }];
        if (t.descanso) p.poder.usadas = [...p.poder.usadas, id];
        return { temporales: t.temporales, caras: caras(pj.poder.artes, t.arte) };
    },
    // Al acabar, la prueba de estrés. Si va junto a otra y se puede acumular, se tira dos veces y vale la menor
    termina(p, pj, { id }) {
        const t = pj.poder.activas.find((a) => a.id === id) ?? falla('Esa transformación ya ha terminado.');
        const cara = caras(pj.poder.artes, t.arte);
        const tiradas = Array.from({ length: t.acumulable && pj.poder.activas.length > 1 ? 2 : 1 }, () => [dado(20), dado(cara)]);
        const total = Math.min(...tiradas.map(suma));
        const clases = clasesHasta(t, t.nivel);
        const { cd } = clases.at(-1);
        const agotamiento = total >= cd ? 0 : clases.length;
        p.poder.activas = p.poder.activas.filter((a) => a.id !== id);
        p.estados = { ...p.estados, agotamiento: Math.min(6, p.estados.agotamiento + agotamiento) };
        if (t.temporales) p.hp_temp = 0;
        return { estres: { nombre: t.name, tiradas, caras: cara, total, cd, superada: !agotamiento, agotamiento } };
    },
};

export function cambiaPoder(p, pj, { accion, ...datos }) {
    if (!pj.poder || !ACCIONES[accion]) falla('Este manual no tiene Puntos de Batalla.');
    p.poder = { ...p.poder };
    const { temporales, caras: cara, ...extra } = ACCIONES[accion](p, pj, datos) ?? {};
    // Los temporales no se suman: vale el mayor
    if (temporales) {
        const ficha = new Ficha(pj);
        p.hp_temp = Math.max(p.hp_temp, temporales === 'maximos' ? ficha.hpMax() : dado(cara) + ficha.mod('CHA'));
    }
    return extra;
}
