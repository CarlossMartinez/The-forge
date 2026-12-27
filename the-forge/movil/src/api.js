import * as almacen from './almacen.js';
import { cambiaMundo, MUNDO, mundoDe, MUNDOS } from './mundo.js';
import { entre, suma } from './reglas/dnd5e.js';
import { falla } from './reglas/errores.js';
import { espaciosDe, Ficha } from './reglas/ficha.js';
import {
    CLASES, CONJUROS, conjurosDe, DOTES, FACCIONES, IDIOMAS, MANUAL, OBJETOS, PODER, rasgosHasta, RAZAS, TRANSFORMACIONES, TRASFONDOS, VERSION_MANUAL,
} from './reglas/manual.js';
import { CARACTERISTICAS, HABILIDADES } from './reglas/modificadores.js';
import { cambiaPoder, clasesDe } from './reglas/poder.js';
import {
    anadeConjurosDeSubclase, compruebaPreparados, conservandoPG, fichaDe, limpia, monta, nuevo, paraPantalla, ponConjuro, ponPGIniciales, rasgosQueLeTocan, siglasDeId,
} from './reglas/personaje.js';
import { SubidaDeNivel } from './reglas/subida.js';

/**
 * Sustituye a src/api.js en la aplicación móvil. Atiende las mismas peticiones que el servidor, pero aquí mismo:
 * las reglas salen del manual que lleva dentro y los personajes se guardan en el dispositivo.
 * Así el creador, la ficha y la subida de nivel son los mismos que en la web.
 */

const num = (v) => (v === undefined || v === null || v === '' ? null : Number(v));
const statsDe = (lista = []) => Object.fromEntries(lista.map((s) => [siglasDeId(s.id), Number(s.value)]));

async function busca(id) {
    const p = await almacen.busca(id);
    if (!p) falla('Este personaje no existe.', 404);
    const mundo = mundoDe(p.manual);
    if (mundo === MUNDO) return p;
    // Se está cargando de nuevo en su apartado: esta pantalla ya no tiene que pintar nada
    if (cambiaMundo(mundo)) return new Promise(() => {});
    return falla(`Este personaje es de ${MUNDOS[mundo].nombre}. Ábrelo desde ese apartado.`);
}

// Cambia un personaje, lo deja comprobado y devuelve la ficha entera recalculada
async function cambia(id, cambio) {
    const { personaje, extra } = await almacen.cambia(id, (p) => {
        if (!p) falla('Este personaje no existe.', 404);
        if (mundoDe(p.manual) !== MUNDO) falla(`Este personaje es de ${MUNDOS[mundoDe(p.manual)].nombre}. Ábrelo desde ese apartado.`);
        const devuelve = cambio(p);
        Object.assign(p, limpia(p).personaje, { manual: VERSION_MANUAL });
        return devuelve;
    });
    return { character: paraPantalla(personaje), ...extra };
}

// ---------- Creación ----------

let catalogo;

function creacion() {
    const con = (lista, extra = () => ({})) => [...lista].map(({ id, name, description, manual_code, modificadores, ...resto }) => (
        { id, name, description, manual_code, modificadores, ...extra(resto) }));
    const rasgos = (e) => ({ rasgos: rasgosHasta(e, 1) });

    catalogo ??= {
        manuales: [MANUAL],
        caracteristicas: Object.entries(CARACTERISTICAS).map(([siglas, nombre], i) => ({ id: i + 1, siglas, nombre })),
        habilidades: Object.entries(HABILIDADES).map(([id, [nombre, caracteristica]]) => ({ id, nombre, caracteristica })),
        razas: con(RAZAS.values(), (r) => ({ ...rasgos(r), datos: r.datos, subrazas: con(r.subrazas, rasgos) })),
        clases: con(CLASES.values(), (c) => ({
            ...rasgos(c), hit_die: c.hit_die, subclass_level: c.reglas.subclass_level, lanzador: Boolean(c.reglas.caster),
            equipo: c.reglas.equipo, oro: c.reglas.oro, subclases: con(c.subclases, rasgos),
        })),
        trasfondos: con(TRASFONDOS.values(), (t) => ({ datos: t.datos, ...rasgos(t) })),
        objetos: [...OBJETOS.values()],
    };
    return catalogo;
}

// El manual de Dragon Ball, para consultarlo
function manualEntero() {
    const con = (lista, extra = () => ({})) => [...lista].map((e) => ({ id: e.id, name: e.name, description: e.description, ...extra(e) }));
    const rasgos = (e) => ({ rasgos: rasgosHasta(e, 20) });
    return {
        razas: con(RAZAS.values(), (r) => ({ ...rasgos(r), datos: r.datos, subrazas: con(r.subrazas, rasgos) })),
        clases: con(CLASES.values(), (c) => ({ ...rasgos(c), hit_die: c.hit_die, subclases: con(c.subclases, rasgos) })),
        trasfondos: con(TRASFONDOS.values(), (t) => ({ ...rasgos(t), datos: t.datos })), dotes: con(DOTES.values()),
        conjuros: conjurosDe({ desde: 0, nivel: 9 }).map((s) => ({ ...s, clases: s.clases.map((id) => CLASES.get(id).name) })),
        objetos: [...OBJETOS.values()], transformaciones: [...TRANSFORMACIONES.values()].map((t) => ({ ...t, clases: clasesDe(t) })),
        poder: PODER, facciones: FACCIONES, idiomas: IDIOMAS,
    };
}

// Lo que manda el creador, como se guarda. Aún puede faltarle casi todo
function desdeCreador(d) {
    const { personaje } = limpia(nuevo({
        name: d.name, description: d.description, alignment: d.alignment, image: d.image, detalles: d.detalles, monedas: d.monedas,
        race_id: d.race_id, subrace_id: d.subrace_id, background_id: d.background_id, elecciones: d.elecciones, stats: statsDe(d.stats),
        clases: [{ id: d.clase_id, level: 1, subclass_id: d.subclass_id }],
        items: d.equipo?.map((o) => ({ id: o.id, quantity: o.cantidad, is_equipped: o.equipado })),
    }));
    if (!personaje.clases.length) falla('Elige una clase.');
    personaje.passives = rasgosQueLeTocan(personaje);
    ponPGIniciales(personaje);
    return { ...personaje, manual: VERSION_MANUAL };
}

async function crea(d) {
    const p = desdeCreador(d);
    const conjuros = d.conjuros ?? [];
    if (conjuros.length) {
        const listos = new Set(conjuros.filter((c) => c.preparado).map((c) => c.id));
        const { id, subclass_id } = p.clases[0];
        for (const h of new SubidaDeNivel(nuevo()).conjurosIniciales(id, subclass_id, conjuros.map((c) => c.id))) {
            ponConjuro(p, h.id, h.level === 0 || listos.has(h.id));
        }
    }
    anadeConjurosDeSubclase(p);
    if (conjuros.length) compruebaPreparados(p);
    const [id] = await almacen.anade([p]);
    almacen.protege();
    return paraPantalla({ ...p, id });
}

// ---------- La ficha durante la partida ----------

function edita(p, d) {
    const { stats, ...campos } = d;
    const aplica = () => {
        Object.assign(p, campos);
        if (stats) Object.assign(p.stats, statsDe(stats));
    };
    if (!stats && !['race_id', 'subrace_id', 'background_id', 'suma_origen'].some((c) => c in campos)) return aplica();

    const deRaza = () => {
        const { race, subrace, level } = monta(p);
        return [...rasgosHasta(race, 1), ...rasgosHasta(subrace, level)].map((r) => r.id);
    };
    return conservandoPG(p, () => {
        const anteriores = deRaza();
        aplica();
        const actuales = deRaza();
        p.passives = [...new Set([...p.passives.filter((id) => !anteriores.includes(id) || actuales.includes(id)), ...actuales.filter((id) => !anteriores.includes(id))])];
    });
}

function elige(p, { clave, elegido }) {
    const eleccion = fichaDe(p).elecciones.find((e) => e.clave === clave) ?? falla('Este personaje no tiene esa elección.');
    if (elegido.length > eleccion.cantidad) falla(`Puedes elegir ${eleccion.cantidad} como máximo.`);
    if (elegido.some((id) => !eleccion.opciones.some((o) => o.id === id))) falla('Has elegido algo que no está entre las opciones.');
    conservandoPG(p, () => { p.elecciones = { ...p.elecciones, [clave]: elegido }; });
}

function descansa(p, { tipo, dados: usa }) {
    const ficha = new Ficha(monta(p));
    const { hp_max, recursos } = ficha.datos();
    const dados = ficha.dadosDeGolpe();
    const gastados = Object.fromEntries(dados.map((d) => [d.id, d.gastados]));
    const largo = tipo === 'largo';
    let recuperado = 0;

    if (largo) {
        recuperado = hp_max - p.hp_current;
        // Se recupera la mitad de los dados de golpe (mínimo uno)
        let quedan = Math.max(1, entre(suma(dados.map((d) => d.total)), 2));
        for (const { id } of dados) {
            const devueltos = Math.min(gastados[id], quedan);
            gastados[id] -= devueltos;
            quedan -= devueltos;
        }
        p.espacios_gastados = {};
        p.estados = { ...p.estados, agotamiento: Math.max(0, p.estados.agotamiento - 1) };
        p.hp_temp = 0;
        p.poder = { ...p.poder, gastados: 0, activas: [], usadas: [] };
    } else {
        for (const [id, cantidad] of Object.entries(usa ?? {})) {
            const dado = dados.find((d) => d.id === Number(id)) ?? falla('Ese dado de golpe no es de una clase del personaje.');
            if (cantidad > dado.total - dado.gastados) falla(`No te quedan tantos dados de golpe de ${dado.clase}.`);
            for (let i = 0; i < cantidad; i++) recuperado += Math.max(0, Math.floor(Math.random() * dado.dado) + 1 + ficha.mod('CON'));
            gastados[id] += cantidad;
        }
        recuperado = Math.min(recuperado, hp_max - p.hp_current);
    }

    recuperado = Math.max(0, recuperado);
    p.hp_current += recuperado;
    if (p.hp_current > 0) p.salvaciones_muerte = { exitos: 0, fallos: 0 };
    p.dados_golpe_gastados = gastados;
    p.recursos_gastados = Object.fromEntries(recursos.filter((r) => !largo && r.recupera !== 'corto').map((r) => [r.nombre, r.gastados]));
    return { recuperado };
}

// Gasta (cambio 1) o devuelve (cambio -1) un espacio de conjuro
function gastaEspacio(p, { nivel, cambio }) {
    const usados = (p.espacios_gastados[nivel] ?? 0) + cambio;
    if (usados > (espaciosDe(monta(p))[nivel] ?? 0)) falla(`No te quedan espacios de nivel ${nivel}.`);
    p.espacios_gastados[nivel] = Math.max(0, usados);
}

function anadeObjeto(p, { item_id, cantidad = 1 }) {
    const ya = p.items.find((o) => o.id === item_id);
    if (ya) ya.quantity += cantidad;
    else p.items.push({ id: item_id, quantity: cantidad, is_equipped: false, is_attuned: false });
}

function cambiaObjeto(p, id, { cantidad, equipado, sintonizado }) {
    const objeto = p.items.find((o) => o.id === id) ?? falla('El personaje no tiene ese objeto.', 404);
    if (sintonizado && !objeto.is_attuned && p.items.filter((o) => o.is_attuned).length >= 3) falla('Solo puedes sintonizar tres objetos a la vez.');
    // Solo se lleva puesta una armadura y un escudo: el que se equipa sustituye al otro
    const tipo = (o) => { const a = OBJETOS.get(o.id)?.datos?.armadura; return a && (a === 'escudo' ? 'escudo' : 'armadura'); };
    if (equipado && tipo(objeto)) {
        for (const otro of p.items) if (tipo(otro) === tipo(objeto)) otro.is_equipped = false;
    }
    objeto.quantity = cantidad ?? objeto.quantity;
    objeto.is_equipped = equipado ?? objeto.is_equipped;
    objeto.is_attuned = sintonizado ?? objeto.is_attuned;
}

function anadeConjuro(p, { spell_id }) {
    if (p.spells.some((s) => s.id === spell_id)) return;
    const conjuro = CONJUROS.get(spell_id) ?? falla('Ese conjuro no está en el manual.');
    const prepara = fichaDe(p).datos().conjuros.some((c) => c.prepara);
    ponConjuro(p, spell_id, conjuro.level === 0 || !prepara);
}

function preparaConjuro(p, id, { preparado }) {
    if (!p.spells.some((s) => s.id === id)) falla('El personaje no tiene ese conjuro.', 404);
    ponConjuro(p, id, preparado);
    // Quitar siempre se puede, aunque siga pasado (p. ej. si le ha bajado la característica)
    if (preparado) compruebaPreparados(p);
}

async function duplica(id) {
    const original = await busca(id);
    const [copia] = await almacen.anade([{ ...original, name: `${original.name.slice(0, 42)} (copia)` }]);
    return { character: paraPantalla(await busca(copia)) };
}

function sube(p, d) {
    const subida = new SubidaDeNivel(p);
    // Con el nivel esperado: un doble toque no sube dos niveles
    if (subida.nivelNuevo !== d.nivel) falla('El personaje ha cambiado de nivel. Vuelve a abrir la subida de nivel.', 409);
    subida.aplica(d);
}

// ---------- Peticiones ----------

// [método, ruta, qué hace (números de la ruta, datos)]
const RUTAS = [
    ['get', /^\/creacion$/, () => creacion()],
    ['post', /^\/creacion\/ficha$/, (_, d) => ({ ficha: fichaDe(desdeCreador(d)).datos() })],
    ['get', /^\/creacion\/clase$/, (_, d) => ({ hechizos: new SubidaDeNivel(nuevo()).opciones(num(d.clase_id), num(d.subclass_id)).hechizos })],
    ['get', /^\/dragon-ball$/, () => manualEntero()],
    ['get', /^\/characters$/, async () => ({ characters: (await almacen.lista()).filter((p) => mundoDe(p.manual) === MUNDO).map(paraPantalla) })],
    ['post', /^\/characters$/, (_, d) => crea(d)],
    ['get', /^\/characters\/(\d+)$/, async ([id]) => ({ character: paraPantalla(await busca(id)) })],
    ['put', /^\/characters\/(\d+)$/, ([id], d) => cambia(id, (p) => { edita(p, d); })],
    ['delete', /^\/characters\/(\d+)$/, async ([id]) => { await almacen.borra(id); return {}; }],
    ['get', /^\/characters\/(\d+)\/level-up$/, async ([id], d) => new SubidaDeNivel(await busca(id)).opciones(num(d.clase_id), num(d.subclass_id))],
    ['post', /^\/characters\/(\d+)\/level-up$/, ([id], d) => cambia(id, (p) => { sube(p, d); })],
    ['put', /^\/characters\/(\d+)\/elecciones$/, ([id], d) => cambia(id, (p) => { elige(p, d); })],
    ['post', /^\/characters\/(\d+)\/descanso$/, ([id], d) => cambia(id, (p) => descansa(p, d))],
    ['post', /^\/characters\/(\d+)\/espacios$/, ([id], d) => cambia(id, (p) => { gastaEspacio(p, d); })],
    ['post', /^\/characters\/(\d+)\/objetos$/, ([id], d) => cambia(id, (p) => { anadeObjeto(p, d); })],
    ['put', /^\/characters\/(\d+)\/objetos\/(\d+)$/, ([id, objeto], d) => cambia(id, (p) => { cambiaObjeto(p, objeto, d); })],
    ['delete', /^\/characters\/(\d+)\/objetos\/(\d+)$/, ([id, objeto]) => cambia(id, (p) => { p.items = p.items.filter((o) => o.id !== objeto); })],
    ['get', /^\/characters\/(\d+)\/conjuros-disponibles$/, async ([id]) => new SubidaDeNivel(await busca(id)).conjurosDisponibles()],
    ['post', /^\/characters\/(\d+)\/conjuros$/, ([id], d) => cambia(id, (p) => { anadeConjuro(p, d); })],
    ['put', /^\/characters\/(\d+)\/conjuros\/(\d+)$/, ([id, conjuro], d) => cambia(id, (p) => { preparaConjuro(p, conjuro, d); })],
    ['delete', /^\/characters\/(\d+)\/conjuros\/(\d+)$/, ([id, conjuro]) => cambia(id, (p) => { p.spells = p.spells.filter((s) => s.id !== conjuro); })],
    ['put', /^\/characters\/(\d+)\/poder$/, ([id], d) => cambia(id, (p) => cambiaPoder(p, monta(p), d))],
    ['post', /^\/characters\/(\d+)\/duplicar$/, ([id]) => duplica(id)],
];

async function request({ method, url, data, params }) {
    for (const [metodo, ruta, hace] of RUTAS) {
        const partes = method === metodo && ruta.exec(url);
        if (!partes) continue;
        try {
            return { data: await hace(partes.slice(1).map(Number), data ?? params ?? {}) };
        } catch (e) {
            if (e.response) throw e;
            console.error(e);
            falla(e?.name === 'QuotaExceededError' ? 'No queda espacio en el dispositivo para guardar el personaje.' : 'No se ha podido leer o guardar en este dispositivo. Cierra la aplicación y vuelve a abrirla.', 500);
        }
    }
    return falla(`No existe ${method} ${url}`, 404);
}

export default {
    request,
    get: (url, { params } = {}) => request({ method: 'get', url, params }),
    post: (url, data) => request({ method: 'post', url, data }),
    put: (url, data) => request({ method: 'put', url, data }),
};
