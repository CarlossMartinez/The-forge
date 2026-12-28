import { pide } from './almacen.js';

/**
 * Pone de acuerdo los personajes de este dispositivo con los de la cuenta. Manda siempre lo guardado aquí: la aplicación no
 * espera a la red para nada, y esto se hace después, cuando hay conexión.
 *
 * De cada personaje que es de una cuenta se guarda aparte (almacen.js) una ficha:
 *   { id, uid, clave (su nombre en la nube), version (la última vista), pendiente (cuántos cambios sin subir), borrado, intento }
 * Cada escritura en la nube suma uno a la versión. Si al subir no es la que se esperaba, es que otro dispositivo se adelantó.
 * Cuando los dos han cambiado el mismo personaje no se elige: se quedan los dos.
 *
 * remoto habla con la nube (firebase.js). Sus documentos: { clave, datos, version, escrito, borrado, cambiado }
 */

export class VersionNueva extends Error {}

const MARCA = (uid) => `cuenta:${uid}`;
const OTRO = ' (otro dispositivo)';

const textoDe = (personaje) => JSON.stringify({ ...personaje, id: undefined });
const fichasDe = async (nube) => (await pide(nube.getAll())).filter((f) => f.clave);

// Pone aquí un cambio de la nube. Devuelve si ha cambiado algo que se vea
const recibe = (almacen, uid, d, admite) => almacen.transaccion('readwrite', async (tabla, nube) => {
    const personaje = d.borrado ? null : JSON.parse(d.datos);
    if (personaje && !admite(personaje)) throw new VersionNueva();
    const ficha = (await fichasDe(nube)).find((f) => f.uid === uid && f.clave === d.clave);

    if (!ficha) {
        if (d.borrado) return false;
        const id = await pide(tabla.add(personaje));
        nube.put({ id, uid, clave: d.clave, version: d.version, pendiente: 0, borrado: false });
        return true;
    }
    // Lo que subió este mismo dispositivo
    if (d.version <= ficha.version) return false;
    ficha.version = d.version;
    const aqui = ficha.borrado ? undefined : await pide(tabla.get(ficha.id));
    // Llegó, aunque se cortara la conexión antes de saberlo
    if (d.escrito === ficha.intento || (aqui && textoDe(aqui) === d.datos)) {
        nube.put(ficha);
        return false;
    }
    if (ficha.pendiente && aqui) {
        // Borrado allí y cambiado aquí: se queda. Cambiado en los dos: el de allí, como otro personaje
        if (personaje) tabla.add({ ...personaje, name: `${personaje.name.slice(0, 50 - OTRO.length)}${OTRO}` });
        nube.put(ficha);
        return Boolean(personaje);
    }
    if (d.borrado) {
        tabla.delete(ficha.id);
        nube.delete(ficha.id);
    } else {
        tabla.put({ ...personaje, id: ficha.id });
        nube.put({ ...ficha, pendiente: 0, borrado: false });
    }
    return true;
});

// Las fichas con algo que subir. Los personajes que aún no son de ninguna cuenta pasan a ser de esta
const porSubir = (almacen, uid) => almacen.transaccion('readwrite', async (tabla, nube) => {
    const fichas = await fichasDe(nube);
    const conFicha = new Set(fichas.map((f) => f.id));
    const nuevas = (await pide(tabla.getAllKeys())).filter((id) => !conFicha.has(id))
        .map((id) => ({ id, uid, clave: crypto.randomUUID(), version: 0, pendiente: 1, borrado: false }));
    nuevas.forEach((f) => nube.put(f));
    return [...fichas.filter((f) => f.uid === uid && f.pendiente), ...nuevas].map((f) => f.id);
});

// Devuelve false si la nube ha cambiado mientras tanto y hay que volver a leerla
async function sube(almacen, remoto, id) {
    const intento = crypto.randomUUID();
    const envio = await almacen.transaccion('readwrite', async (tabla, nube) => {
        const ficha = await pide(nube.get(id));
        if (!ficha?.pendiente) return null;
        nube.put({ ...ficha, intento });
        return { ...ficha, datos: ficha.borrado ? '' : textoDe(await pide(tabla.get(id))) };
    });
    if (!envio) return true;

    const version = envio.version + 1;
    if (!await remoto.escribe({ clave: envio.clave, datos: envio.datos, version, escrito: intento, borrado: envio.borrado })) return false;

    await almacen.transaccion('readwrite', async (_, nube) => {
        const ficha = await pide(nube.get(id));
        if (!ficha) return;
        // Lo que se haya cambiado mientras se subía sigue pendiente
        const pendiente = ficha.pendiente - envio.pendiente;
        if (envio.borrado) nube.delete(id);
        else nube.put({ ...ficha, version, pendiente });
    });
    return true;
}

/**
 * Trae lo nuevo de la cuenta y sube lo de aquí. Devuelve si han cambiado los personajes de este dispositivo.
 * admite(personaje) dice si esta versión de la aplicación lo entiende.
 */
export async function sincroniza(almacen, remoto, uid, admite = () => true) {
    let cambiado = false;
    for (let vuelta = 0; vuelta < 5; vuelta++) {
        const marca = await almacen.transaccion('readonly', (_, nube) => pide(nube.get(MARCA(uid))));
        const docs = await remoto.desde(marca?.hasta ?? null);
        for (const d of docs) cambiado = await recibe(almacen, uid, d, admite) || cambiado;
        if (docs.length) await almacen.transaccion('readwrite', (_, nube) => pide(nube.put({ id: MARCA(uid), hasta: docs.at(-1).cambiado })));

        let alDia = true;
        for (const id of await porSubir(almacen, uid)) alDia = await sube(almacen, remoto, id) && alDia;
        if (alDia) return cambiado;
    }
    throw new Error('Otro dispositivo está cambiando los mismos personajes.');
}

// ---------- Cuentas ----------

// { pendientes: cuántos faltan por subir a esta cuenta, ajenos: cuántos de este dispositivo son de otra }
export const cuenta = (almacen, uid) => almacen.transaccion('readonly', async (tabla, nube) => {
    const fichas = await fichasDe(nube);
    const conFicha = new Set(fichas.map((f) => f.id));
    return {
        pendientes: fichas.filter((f) => f.uid === uid && f.pendiente).length + (await pide(tabla.getAllKeys())).filter((id) => !conFicha.has(id)).length,
        ajenos: fichas.filter((f) => f.uid !== uid && !f.borrado).length,
    };
});

// Los personajes de esas cuentas dejan de serlo, y se quedan aquí como los que se crean sin cuenta
const suelta = async (nube, es) => {
    for (const f of await pide(nube.getAll())) if (es(f.uid ?? f.id.replace('cuenta:', ''))) nube.delete(f.id);
};

export const desvincula = (almacen, uid) => almacen.transaccion('readwrite', (_, nube) => suelta(nube, (u) => u === uid));
export const adopta = (almacen, uid) => almacen.transaccion('readwrite', (_, nube) => suelta(nube, (u) => u !== uid));

// Quita de este dispositivo los de la cuenta. En la nube siguen
export const quita = (almacen, uid) => almacen.transaccion('readwrite', async (tabla, nube) => {
    for (const f of await fichasDe(nube)) if (f.uid === uid) tabla.delete(f.id);
    await suelta(nube, (u) => u === uid);
});
