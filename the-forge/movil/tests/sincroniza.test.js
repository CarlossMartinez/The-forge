import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import assert from 'node:assert/strict';
import test from 'node:test';
import { adopta, cuenta, quita, sincroniza, VersionNueva } from '../src/sincroniza.js';

let cuantos = 0;
// Cada dispositivo es otra copia de almacen.js con su propia base de datos
async function dispositivo() {
    const almacen = await import(`../src/almacen.js?${++cuantos}`);
    globalThis.indexedDB = new IDBFactory();
    await almacen.lista();
    return almacen;
}

// La nube, con las mismas condiciones que firestore.rules. corta: la próxima escritura llega, pero no se sabe
function nube() {
    const cuentas = {};
    let hora = 0;
    const de = (uid) => {
        const docs = cuentas[uid] ??= new Map();
        return {
            docs, escrituras: 0, corta: false,
            async desde(momento) {
                return structuredClone([...docs.values()].filter((d) => !momento || d.cambiado[0] > momento[0]).sort((a, b) => a.cambiado[0] - b.cambiado[0]));
            },
            async escribe(d) {
                if (docs.has(d.clave) && docs.get(d.clave).version !== d.version - 1) return false;
                docs.set(d.clave, { ...d, cambiado: [++hora, 0] });
                this.escrituras++;
                if (this.corta) {
                    this.corta = false;
                    throw new Error('sin red');
                }
                return true;
            },
        };
    };
    return de;
}

const pj = (name, extra) => ({ name, manual: '1.0.0', hp_current: 10, ...extra });
const nombres = async (d) => (await d.lista()).map((p) => p.name).sort();
const pon = (d, id, campos) => d.cambia(id, (p) => { Object.assign(p, campos); });

test('lo creado, cambiado y borrado en un dispositivo llega al otro', async () => {
    const [a, b, remoto] = [await dispositivo(), await dispositivo(), nube()('yo')];
    const [id] = await a.anade([pj('Ana'), pj('Blas')]);
    assert.equal(await sincroniza(a, remoto, 'yo'), false);
    assert.equal(await sincroniza(b, remoto, 'yo'), true);
    assert.deepEqual(await nombres(b), ['Ana', 'Blas']);

    await pon(a, id, { hp_current: 3 });
    assert.equal((await cuenta(a, 'yo')).pendientes, 1);
    await sincroniza(a, remoto, 'yo');
    assert.equal((await cuenta(a, 'yo')).pendientes, 0);
    await sincroniza(b, remoto, 'yo');
    const enB = (await b.lista()).find((p) => p.name === 'Ana');
    assert.equal(enB.hp_current, 3);

    await b.borra(enB.id);
    await sincroniza(b, remoto, 'yo');
    await sincroniza(a, remoto, 'yo');
    assert.deepEqual(await nombres(a), ['Blas']);
    assert.ok([...remoto.docs.values()].some((d) => d.borrado && d.datos === ''));
});

test('sin cambios no se vuelve a escribir nada', async () => {
    const [a, remoto] = [await dispositivo(), nube()('yo')];
    await a.anade([pj('Ana')]);
    for (let i = 0; i < 3; i++) await sincroniza(a, remoto, 'yo');
    assert.equal(remoto.escrituras, 1);
});

test('si los dos cambian el mismo personaje, se quedan los dos', async () => {
    const [a, b, remoto] = [await dispositivo(), await dispositivo(), nube()('yo')];
    const [id] = await a.anade([pj('Ana')]);
    await sincroniza(a, remoto, 'yo');
    await sincroniza(b, remoto, 'yo');
    await pon(a, id, { hp_current: 1 });
    await pon(b, (await b.lista())[0].id, { hp_current: 2 });
    await sincroniza(a, remoto, 'yo');
    await sincroniza(b, remoto, 'yo');
    await sincroniza(a, remoto, 'yo');
    for (const d of [a, b]) assert.deepEqual((await d.lista()).map((p) => [p.name, p.hp_current]).sort(), [['Ana (otro dispositivo)', 1], ['Ana', 2]]);
});

test('borrar en uno no se lleva lo que se cambió en el otro', async () => {
    const [a, b, remoto] = [await dispositivo(), await dispositivo(), nube()('yo')];
    const [id] = await a.anade([pj('Ana'), pj('Blas')]);
    await sincroniza(a, remoto, 'yo');
    await sincroniza(b, remoto, 'yo');
    const [ana, blas] = await b.lista();
    // Ana: borrada en a y cambiada en b. Blas: al revés
    await a.borra(id);
    await pon(a, id + 1, { hp_current: 5 });
    await pon(b, ana.id, { hp_current: 4 });
    await b.borra(blas.id);
    for (const d of [a, b, a]) await sincroniza(d, remoto, 'yo');
    for (const d of [a, b]) assert.deepEqual((await d.lista()).map((p) => [p.name, p.hp_current]).sort(), [['Ana', 4], ['Blas', 5]]);
});

test('si se corta al subir, no se repite el personaje', async () => {
    const [a, remoto] = [await dispositivo(), nube()('yo')];
    const [id] = await a.anade([pj('Ana')]);
    remoto.corta = true;
    await assert.rejects(sincroniza(a, remoto, 'yo'), /sin red/);
    await sincroniza(a, remoto, 'yo');
    await pon(a, id, { hp_current: 2 });
    remoto.corta = true;
    await assert.rejects(sincroniza(a, remoto, 'yo'), /sin red/);
    await pon(a, id, { hp_current: 1 });
    await sincroniza(a, remoto, 'yo');
    assert.deepEqual((await a.lista()).map((p) => [p.name, p.hp_current]), [['Ana', 1]]);
    assert.equal(remoto.docs.size, 1);
    assert.equal(JSON.parse([...remoto.docs.values()][0].datos).hp_current, 1);
});

test('lo que se cambia mientras se sube queda pendiente', async () => {
    const [a, remoto] = [await dispositivo(), nube()('yo')];
    const [id] = await a.anade([pj('Ana')]);
    const { escribe } = remoto;
    remoto.escribe = async function (d) {
        await pon(a, id, { hp_current: 7 });
        return escribe.call(this, d);
    };
    // El primer envío crea la ficha antes de escribir, así que el cambio se apunta
    await sincroniza(a, remoto, 'yo');
    remoto.escribe = escribe;
    assert.equal((await cuenta(a, 'yo')).pendientes, 1);
    await sincroniza(a, remoto, 'yo');
    assert.equal(JSON.parse([...remoto.docs.values()][0].datos).hp_current, 7);
});

test('los personajes de una cuenta no pasan solos a otra', async () => {
    const [a, de] = [await dispositivo(), nube()];
    const [mia, otra] = [de('yo'), de('otra')];
    await a.anade([pj('Ana')]);
    await sincroniza(a, mia, 'yo');
    await sincroniza(a, otra, 'otra');
    assert.equal(otra.docs.size, 0);
    assert.deepEqual(await cuenta(a, 'otra'), { pendientes: 0, ajenos: 1 });

    await adopta(a, 'otra');
    await sincroniza(a, otra, 'otra');
    assert.equal(otra.docs.size, 1);
    // Al volver a la primera cuenta, los suyos se recuperan
    await sincroniza(a, mia, 'yo');
    assert.equal((await a.lista()).length, 2);
});

test('al salir quitándolos, siguen en la cuenta', async () => {
    const [a, remoto] = [await dispositivo(), nube()('yo')];
    await a.anade([pj('Ana')]);
    await sincroniza(a, remoto, 'yo');
    await quita(a, 'yo');
    assert.deepEqual(await a.lista(), []);
    await sincroniza(a, remoto, 'yo');
    assert.deepEqual(await nombres(a), ['Ana']);
});

test('con un personaje de una versión más nueva se para sin tocar nada', async () => {
    const [a, b, remoto] = [await dispositivo(), await dispositivo(), nube()('yo')];
    await a.anade([pj('Ana', { manual: '1.9.0' })]);
    await sincroniza(a, remoto, 'yo');
    await b.anade([pj('Blas')]);
    await assert.rejects(sincroniza(b, remoto, 'yo', (p) => p.manual === '1.0.0'), VersionNueva);
    assert.deepEqual(await nombres(b), ['Blas']);
    assert.equal(remoto.docs.size, 1);
});

test('los personajes guardados antes de que hubiera cuentas siguen ahí', async () => {
    const almacen = await import(`../src/almacen.js?${++cuantos}`);
    globalThis.indexedDB = new IDBFactory();
    await new Promise((bien) => {
        const peticion = indexedDB.open('the-forge', 1);
        peticion.onupgradeneeded = () => peticion.result.createObjectStore('personajes', { keyPath: 'id', autoIncrement: true }).add(pj('Vieja'));
        peticion.onsuccess = () => { peticion.result.close(); bien(); };
    });
    assert.deepEqual(await nombres(almacen), ['Vieja']);
    await almacen.anade([pj('Nueva')]);
    assert.deepEqual(await nombres(almacen), ['Nueva', 'Vieja']);
});
