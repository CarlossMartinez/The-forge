import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import './reglas-del-servidor.js';

const { default: api } = await import('../src/api.js');

/**
 * La aplicación móvil repite en JavaScript las cuentas del servidor. Aquí se rehacen personajes creados al azar en el
 * servidor de verdad y todo tiene que salir igual. El archivo se crea con movil/scripts/fichas-del-servidor.php.
 */
const casos = JSON.parse(readFileSync(process.env.CASOS ?? new URL('./servidor.json', import.meta.url), 'utf8'));

const porId = (lista) => lista.toSorted((a, b) => (a.id ?? a[0] ?? a) - (b.id ?? b[0] ?? b));
const porNombre = (lista) => lista.toSorted((a, b) => (a.nombre < b.nombre ? -1 : 1));

// El orden de objetos, conjuros y rasgos no significa nada
function ordena({ ficha, spells, items, feats, passives, escalas, ...pj }) {
    const { ataques, hechizos, grimorio, competencias, idiomas, sentidos, resistencias, recursos, elecciones, ca, ...numeros } = ficha;
    return {
        ...pj, escalas: { ...escalas }, spells: porId(spells), items: porId(items), feats: porId(feats), passives: porId(passives),
        ficha: {
            ...numeros, ataques: porNombre(ataques), hechizos: porId(hechizos), grimorio: porId(grimorio), recursos: porNombre(recursos),
            competencias: competencias.toSorted(), idiomas: idiomas.toSorted(), sentidos: sentidos.toSorted(), resistencias: resistencias.toSorted(),
            elecciones: elecciones.toSorted((a, b) => (a.clave < b.clave ? -1 : 1)), ca: { ...ca, desglose: porNombre(ca.desglose) },
        },
    };
}

function resumen(pj) {
    const caracteristicas = structuredClone(pj.ficha.caracteristicas);
    for (const c of Object.values(caracteristicas)) delete c.id;
    const { level, hp_max, hp_current, hp_temp, escalas, spell_slots, subclass_name } = pj;
    return ordena({
        level, hp_max, hp_current, hp_temp, escalas, spell_slots, subclass_name, ficha: { ...pj.ficha, caracteristicas },
        spells: pj.spells.map((s) => [s.id, s.is_prepared]), items: pj.items.map((o) => [o.id, o.quantity, o.is_equipped, o.is_attuned]),
        feats: pj.feats.map((d) => d.id), passives: pj.passives.map((r) => r.id),
    });
}

for (const [n, { crea, creado, pasos, final }] of casos.entries()) {
    test(`${crea.name}: igual que en el servidor (${n + 1} de ${casos.length})`, async () => {
        const { id } = (await api.post('/characters', crea)).data;
        const ver = async () => resumen((await api.get(`/characters/${id}`)).data.character);
        assert.deepEqual(await ver(), ordena(creado));

        for (const [metodo, ruta, datos, aceptado] of pasos) {
            const res = await api[metodo](`/characters/${id}${ruta}`, datos).catch((e) => e);
            assert.equal(!(res instanceof Error), aceptado, `${metodo} ${ruta} ${JSON.stringify(datos)}: ${res.message}`);
        }
        assert.deepEqual(await ver(), ordena(final));
    });
}
