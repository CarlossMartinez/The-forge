import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import datos from '../manual/dragonball.json' with { type: 'json' };

// Como si se hubiera pasado al apartado de Dragon Ball
globalThis.localStorage = { getItem: () => 'dragonball' };
const { default: api } = await import('../src/api.js');
const { CONJUROS, idDe, RAZAS, TRANSFORMACIONES } = await import('../src/reglas/manual.js');
const { archivoDe, codigoDe, leeArchivo, leeCodigo } = await import('../src/compartir.js');
const { nuevo } = await import('../src/reglas/personaje.js');
const { SECCIONES } = await import('../../src/dragonball/apartados.js');
const almacen = await import('../src/almacen.js');

const { data: creacion } = await api.get('/creacion');
const stats = (valor) => creacion.caracteristicas.map((c) => ({ id: c.id, value: valor }));
const clase = (nombre) => creacion.clases.find((c) => c.name === nombre);
const raza = (nombre) => creacion.razas.find((r) => r.name === nombre);
const forma = (nombre) => idDe('transformacion', nombre);

async function crea(nombreRaza, { subraza, nombreClase = 'Guerrero', nivel = 1, valor = 14, ...mas } = {}) {
    const r = raza(nombreRaza);
    const { data } = await api.post('/characters', {
        name: nombreRaza, clase_id: clase(nombreClase).id, race_id: r.id, subrace_id: r.subrazas.find((s) => s.name === subraza)?.id ?? null, stats: stats(valor), ...mas,
    });
    const url = `/characters/${data.id}`;
    const ver = async () => (await api.get(url)).data.character;
    for (let n = 2; n <= nivel; n++) await api.post(`${url}/subir-nivel`, { clase_id: clase(nombreClase).id, modo: 'media' });
    return { url, ver, poder: async (accion, campos) => (await api.put(`${url}/poder`, { accion, ...campos })).data };
}
const rechaza = (promesa, texto) => assert.rejects(promesa, (e) => texto.test(e.response?.data?.message ?? e.message));

test('la web con base de datos lleva el mismo manual', () => {
    const deLaWeb = JSON.parse(readFileSync(new URL('../../../back-forge/public/Data/dbdd/dbdd.json', import.meta.url), 'utf8'));
    assert.deepEqual(deLaWeb, datos);
});

test('todo lo que nombra el manual existe', () => {
    const objetos = new Set(datos.objetos.map((o) => o.name));
    const conjuros = new Set(datos.conjuros.map((s) => s.name));
    for (const e of [...datos.razas, ...datos.trasfondos]) {
        for (const nombre of Object.keys((e.datos ?? e).equipo)) assert.ok(objetos.has(nombre), `${e.name}: ${nombre}`);
    }
    for (const c of datos.clases) {
        for (const nombre of (c.progression.equipo ?? []).flat().flatMap((a) => Object.keys(a))) assert.ok(objetos.has(nombre), `${c.name}: ${nombre}`);
        for (const nombre of c.subclases.flatMap((s) => s.conjuros)) assert.ok(conjuros.has(nombre), `${c.name}: ${nombre}`);
    }
    const origenes = new Set(datos.razas.flatMap((r) => [r, ...r.subrazas]).map((r) => r.name));
    for (const o of [...datos.transformaciones.flatMap((t) => t.para ?? []), ...datos.dotes.flatMap((d) => d.requisito?.origen ?? [])]) assert.ok(origenes.has(o), o);
});

test('de otros mundos no queda nada', () => {
    assert.deepEqual([...RAZAS.values()].map((r) => r.name).toSorted(), ['Androide', 'Clan de Freezer', 'Híbrido', 'Majin', 'Namekiano', 'Saiyan', 'Shinjin', 'Terrícola']);
    assert.ok(datos.objetos.every((o) => o.rarity === 'Common' || o.description.includes('En el manual') || o.name.startsWith('Poción de curación')));
    assert.ok(!/(?<!\p{L})(druida|monje|paladín|pícaro)(?!\p{L})/iu.test(datos.clases.flatMap((c) => c.rasgos.map((r) => r.at(-1))).join(' ')));
});

test('cualquier origen con cualquier clase se calcula, y se pueden hacer todas sus elecciones', async () => {
    for (const r of creacion.razas) {
        for (const s of r.subrazas.length ? r.subrazas : [null]) {
            for (const c of creacion.clases) {
                const elecciones = {};
                let pj;
                // Una elección puede abrir otra
                for (let i = 0; i < 4; i++) {
                    pj = (await api.post('/creacion/ficha', { clase_id: c.id, subclass_id: c.subclass_level <= 1 ? c.subclases[0].id : null, race_id: r.id, subrace_id: s?.id ?? null, background_id: creacion.trasfondos[0].id, stats: stats(13), elecciones })).data;
                    for (const e of pj.ficha.elecciones.filter((x) => x.pendientes)) elecciones[e.clave] = e.opciones.slice(0, e.cantidad).map((o) => o.id);
                }
                const nombre = `${r.name} ${s?.name ?? ''} ${c.name}`;
                assert.ok(pj.ficha.elecciones.every((e) => e.cantidad > 0 && !e.pendientes), `${nombre}: ${JSON.stringify(pj.ficha.elecciones.filter((e) => e.pendientes || !e.cantidad).map((e) => e.clave))}`);
                assert.ok(pj.ficha.hp_max > 0 && pj.ficha.ca.total >= 10 && pj.ficha.velocidad > 0, nombre);
                assert.doesNotMatch(JSON.stringify(pj.ficha), /null,"nombre"|undefined|NaN/, nombre);
            }
        }
    }
});

test('Puntos de Batalla: entrenamiento, impulsos y lo que se gana al llegar a cada cifra', async () => {
    const { url, ver, poder } = await crea('Terrícola');
    let { poder: p, spells } = await ver();
    const extra = p.artes.find((a) => a.name === 'Energía').caras / 2;
    assert.equal(p.maximo, 1 + extra);
    assert.deepEqual(spells.filter((s) => s.dado).map((s) => s.name), ['Golpe de fuerza fulgurante', 'Ráfaga espiritual']);
    assert.equal(p.vuelo, 0);

    await poder('entrena', { puntos: 24 - extra });
    p = (await ver()).poder;
    assert.deepEqual([p.maximo, p.vuelo], [25, 20]);
    await poder('gasta', { puntos: 20 });
    await rechaza(poder('gasta', { puntos: 6 }), /No te quedan/);
    assert.equal((await ver()).poder.quedan, 5);
    await api.post(`${url}/descanso`, { tipo: 'largo' });
    const pj = await ver();
    assert.equal(pj.poder.quedan, 25);
    assert.equal(pj.poder.nivel_de_poder, 10 * pj.hp_current * 1 * 25);

    await poder('entrena', { puntos: 25 });
    assert.ok((await ver()).ficha.elecciones.some((e) => e.titulo === 'Alma de dragón'));
});

test('el nivel de poder se puede fijar a mano y volver a calcular', async () => {
    const { url, ver, poder } = await crea('Saiyan');
    const calculado = (await ver()).poder.nivel_de_poder;
    await poder('nivel', { valor: 9001 });
    await poder('transforma', { id: forma('Gran simio'), nivel: 1 });
    await api.post(`${url}/descanso`, { tipo: 'largo' });
    assert.equal((await ver()).poder.nivel_de_poder, 9001);
    await poder('nivel', { valor: null });
    assert.equal((await ver()).poder.nivel_de_poder, calculado);
});

test('Super Saiyan: hay que dominarlo, cuesta lo de cada clase y al acabar hay prueba de estrés', async () => {
    const { url, ver, poder } = await crea('Saiyan');
    const id = forma('Super Saiyan');
    await rechaza(poder('transforma', { id, nivel: 1 }), /no dominas/);
    await poder('aprende', { id, nivel: 2 });
    await rechaza(poder('transforma', { id, nivel: 2 }), /hacen falta 20/);
    await poder('entrena', { puntos: 40 });

    const antes = await ver();
    await poder('transforma', { id, nivel: 2 });
    let pj = await ver();
    assert.equal(antes.poder.quedan - pj.poder.quedan, 20);
    assert.equal(pj.poder.nivel_de_poder, 10 * pj.hp_current * pj.poder.maximo * 100);
    assert.equal(pj.ficha.caracteristicas.STR.prueba, pj.ficha.caracteristicas.STR.mod + 2);
    assert.equal(pj.ficha.habilidades.atletismo.bono, antes.ficha.habilidades.atletismo.bono + 2);
    assert.equal(pj.ficha.salvaciones.STR.bono, antes.ficha.salvaciones.STR.bono);

    await rechaza(poder('transforma', { id: forma('Gran simio'), nivel: 1 }), /Deja antes/);
    await poder('aprende', { id: forma('Kaio-ken'), nivel: 1 });
    await poder('transforma', { id: forma('Kaio-ken'), nivel: 1, puntos: 3 });
    assert.equal((await ver()).poder.multiplicador, 600);

    const { estres } = await poder('termina', { id });
    pj = await ver();
    assert.equal(estres.cd, 18);
    assert.equal(pj.estados.agotamiento, estres.total >= 18 ? 0 : 2);
    assert.deepEqual(pj.poder.activas.map((t) => t.name), ['Kaio-ken']);
    await api.post(`${url}/descanso`, { tipo: 'largo' });
    assert.equal((await ver()).poder.activas.length, 0);
});

test('las transformaciones del origen no se aprenden, se usan una vez por descanso y las ajenas no se pueden aprender', async () => {
    const saiyan = await crea('Saiyan');
    const id = forma('Gran simio');
    await saiyan.poder('transforma', { id, nivel: 1 });
    let pj = await saiyan.ver();
    assert.equal(pj.hp_temp, pj.ficha.hp_max);
    await saiyan.poder('termina', { id });
    assert.equal((await saiyan.ver()).hp_temp, 0);
    await rechaza(saiyan.poder('transforma', { id, nivel: 1 }), /descanso largo/);
    await rechaza(saiyan.poder('aprende', { id: forma('Evolución definitiva'), nivel: 2 }), /Tu origen/);

    const freezer = await crea('Clan de Freezer');
    const dominada = async () => (await freezer.ver()).poder.transformaciones.find((t) => t.name === 'Poder suprimido').dominada;
    assert.equal(await dominada(), 0);
    pj = await freezer.ver();
    assert.ok(pj.poder.transformaciones.every((t) => t.name !== 'Super Saiyan'));
});

test('Barrera de luz suma a la CA mientras dura', async () => {
    const { ver, poder } = await crea('Shinjin', { subraza: 'Kaioshin' });
    await poder('entrena', { puntos: 20 });
    await poder('aprende', { id: forma('Barrera de luz'), nivel: 2 });
    const antes = (await ver()).ficha.ca.total;
    await poder('transforma', { id: forma('Barrera de luz'), nivel: 2 });
    assert.equal((await ver()).ficha.ca.total, antes + 1);
});

test('el arte de Alma da conjuros de cualquier clase, uno por descanso largo', async () => {
    const { ver, poder } = await crea('Terrícola');
    const de = (nivel, n) => [...CONJUROS.values()].filter((s) => s.level === nivel)[n].id;
    await rechaza(poder('alma', { conjuro: de(2, 0) }), /demasiado alto/);
    await rechaza(poder('alma', { conjuro: de(0, 0) }), /nivel 1 o más/);
    const maximo = (await ver()).poder.max_alma;
    for (let i = 0; i < maximo; i++) await poder('alma', { conjuro: de(1, i) });
    await rechaza(poder('alma', { conjuro: de(1, 9) }), /Ya conoces todos/);
    const pj = await ver();
    const { name } = CONJUROS.get(de(1, 0));
    assert.ok(pj.spells.some((s) => s.name === name && s.dado));
    assert.ok(pj.ficha.recursos.some((r) => r.nombre === `Gratis: ${name}` && r.recupera === 'largo'));
});

test('un enlace lleva el poder y las monedas quedan en zeni', async () => {
    const p = nuevo({
        name: 'Kale', level: 1, hp_max: 9, hp_current: 9, clases: [{ id: idDe('clase', 'Berserker'), level: 1, subclass_id: null }], race_id: idDe('raza', 'Saiyan'),
        monedas: { po: 12, pp: 5, pe: 1 }, poder: { ...nuevo({}).poder, pb: 20, aprendidas: [{ id: forma('Super Saiyan'), nivel: 1 }] },
    });
    const { personaje } = await leeCodigo(await codigoDe(p));
    assert.deepEqual(personaje.poder, p.poder);
    assert.deepEqual(personaje.monedas, { po: 13 });
});

test('los personajes de D&D no se mezclan, y la copia de seguridad los lleva intactos', async () => {
    const deDnd = { ...nuevo({ name: 'Brunilda', level: 1, clases: [{ id: idDe('clase', 'Clérigo'), level: 1, subclass_id: null }], race_id: idDe('raza', 'Enano'), detalles: { notas: 'Secreto' } }), manual: '1.0.0' };
    const [id] = await almacen.anade([deDnd]);
    assert.ok((await api.get('/characters')).data.characters.every((c) => c.name !== 'Brunilda'));
    await rechaza(api.get(`/characters/${id}`), /es de D&D/);
    await rechaza(api.put(`/characters/${id}`, { inspiracion: true }), /es de D&D/);

    const guardado = await almacen.busca(id);
    const texto = archivoDe([guardado], { notas: true });
    assert.deepEqual({ ...JSON.parse(texto).personajes[0], id }, guardado);
    assert.ok(!archivoDe([guardado]).includes('Secreto'));
    assert.deepEqual(leeArchivo(texto), [{ mundo: 'dnd' }]);
});

test('los apartados del manual enseñan todo sin huecos', async () => {
    const { data: manual } = await api.get('/dragon-ball');
    for (const { clave, entradas, filtra } of SECCIONES) {
        const lista = entradas(manual);
        assert.ok(lista.length, clave);
        assert.equal(new Set(lista.map((e) => e.id)).size, lista.length, clave);
        if (filtra) assert.ok(lista.some((e) => e.propio) && lista.some((e) => !e.propio), clave);
        assert.doesNotMatch(JSON.stringify(lista), /undefined|NaN|null|\bpo\b/, clave);
    }
    assert.equal(TRANSFORMACIONES.size, datos.transformaciones.length);
});
