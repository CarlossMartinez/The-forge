import assert from 'node:assert/strict';
import test from 'node:test';
import { deflateSync } from 'node:zlib';
import { archivoDe, codigoDe, codigoEn, comparaVersiones, CopiaNoValida, leeArchivo, leeCodigo } from '../src/compartir.js';
import { CLASES, CONJUROS, DOTES, idDe, OBJETOS, RAZAS, RASGOS, SUBRAZAS, TRASFONDOS, VERSION_MANUAL } from '../src/reglas/manual.js';
import { limpia, nuevo } from '../src/reglas/personaje.js';
import datos from '../manual/manual.json' with { type: 'json' };

const maga = () => nuevo({
    name: 'Ñusta 🧙', level: 3, hp_max: 20, hp_current: 7, clases: [{ id: idDe('clase', 'Mago'), level: 3, subclass_id: null }],
    race_id: idDe('raza', 'Namekiano'), detalles: { historia: 'Larga', notas: 'Secreto' },
    spells: [{ id: idDe('conjuro', 'Flecha ácida'), is_prepared: true }], items: [{ id: idDe('objeto', 'Garrote'), quantity: 2, is_equipped: true, is_attuned: false }],
});
const comoCodigo = (corta) => `1.${deflateSync(JSON.stringify(corta)).toString('base64url')}`;

test('cada cosa del manual tiene su propio número', () => {
    assert.equal(CLASES.size, datos.clases.length);
    assert.equal(CONJUROS.size, datos.conjuros.length);
    assert.equal(OBJETOS.size, datos.objetos.length);
    assert.equal(RAZAS.size, datos.razas.length);
    assert.equal(SUBRAZAS.size, datos.razas.flatMap((r) => r.subrazas).length);
    assert.equal(TRASFONDOS.size, datos.trasfondos.length);
    assert.equal(DOTES.size, datos.dotes.length);
    const rasgos = [...datos.clases.flatMap((c) => [c, ...c.subclases]), ...datos.razas.flatMap((r) => [r, ...r.subrazas]), ...datos.trasfondos].flatMap((e) => e.rasgos.map((r) => r.at(-2)));
    assert.equal(RASGOS.size, new Set(rasgos).size);
});

test('el enlace y el archivo devuelven el mismo personaje, sin las notas si no se piden', async () => {
    const sinNotas = maga();
    delete sinNotas.detalles.notas;
    assert.deepEqual(await leeCodigo(await codigoDe(maga())), { personaje: sinNotas, manual: VERSION_MANUAL, perdidos: 0 });
    assert.deepEqual((await leeCodigo(await codigoDe(maga(), { notas: true }))).personaje, maga());
    assert.deepEqual((await leeCodigo(await codigoDe(maga(), { textos: false }))).personaje.detalles, {});
    assert.deepEqual(leeArchivo(archivoDe([maga(), maga()], { notas: true })).map((c) => c.personaje), [maga(), maga()]);
    assert.ok(!archivoDe([maga()]).includes('Secreto'));
});

test('dice con qué versión se hizo y cuántas cosas no están en este manual', async () => {
    const archivo = JSON.parse(archivoDe([maga()]));
    archivo.personajes[0].manual = '9.0.0';
    archivo.personajes[0].spells.push({ id: 1, is_prepared: true });
    const [copia] = leeArchivo(JSON.stringify(archivo));
    assert.equal(copia.manual, '9.0.0');
    assert.equal(copia.perdidos, 1);
    assert.equal(copia.personaje.spells.length, 1);
    assert.ok(comparaVersiones('1.10.0', '1.9.0') > 0);
});

test('rechaza lo que no es un personaje', async () => {
    for (const codigo of ['1.', '1.abc', '1.____', '2.abc', comoCodigo(null), comoCodigo([]), comoCodigo({ k: [] }), comoCodigo({ k: [[1, 1, null]] }), comoCodigo({ n: 'x'.repeat(3_000_000) })]) {
        await assert.rejects(leeCodigo(codigo), CopiaNoValida, codigo.slice(0, 20));
    }
    for (const texto of ['', '{}', '[]', 'null', '{"formato":"the-forge/personajes","personajes":[null]}']) assert.throws(() => leeArchivo(texto), CopiaNoValida);
});

test('corrige los valores imposibles de una copia hecha a mano', () => {
    const { personaje: p } = limpia({
        ...maga(), name: { a: 1 }, hp_current: 'mucho', hp_max: -4, image: 'javascript:alert(1)', stats: { STR: 999, DEX: null }, estados: 'x', elecciones: { a: 'b' },
        clases: [{ id: idDe('clase', 'Mago'), level: 50, subclass_id: idDe('subclase', 'Campeón') }, { id: idDe('clase', 'Héroe'), level: 5 }],
        items: [null, 3, { id: idDe('objeto', 'Garrote'), quantity: -1, is_equipped: 'sí' }],
    });
    assert.deepEqual([p.name, p.hp_current, p.hp_max, p.image, p.stats.STR, p.stats.DEX, p.level], ['Sin nombre', 1, 1, null, 30, 10, 20]);
    assert.deepEqual(p.clases, [{ id: idDe('clase', 'Mago'), level: 20, subclass_id: null }]);
    assert.deepEqual(p.items, [{ id: idDe('objeto', 'Garrote'), quantity: 1, is_equipped: false, is_attuned: false }]);
    assert.deepEqual(p.estados, { lista: [], agotamiento: 0 });
});

test('encuentra el enlace dentro de un mensaje', () => {
    assert.equal(codigoEn('Mira: https://x.github.io/The-forge/#/importar/1.a-B_9 ¡dale!'), '1.a-B_9');
    assert.equal(codigoEn('hola'), null);
});
