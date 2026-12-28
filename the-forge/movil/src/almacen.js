// Los personajes, guardados en este dispositivo (IndexedDB). Cada uno es un objeto como VACIO en reglas/personaje.js, con su id.
// Aparte, en NUBE, va qué falta por subir a la cuenta de cada uno (ver sincroniza.js): así no viaja al compartirlos ni al duplicarlos

const TABLA = 'personajes';
const NUBE = 'nube';
let abierta;

function abre() {
    abierta ??= new Promise((bien, mal) => {
        const peticion = indexedDB.open('the-forge', 2);
        peticion.onupgradeneeded = ({ oldVersion }) => {
            if (oldVersion < 1) peticion.result.createObjectStore(TABLA, { keyPath: 'id', autoIncrement: true });
            peticion.result.createObjectStore(NUBE, { keyPath: 'id' });
        };
        peticion.onsuccess = () => {
            // Si el navegador la cierra (o la borra el usuario), la próxima vez se abre de nuevo
            peticion.result.onclose = () => { abierta = undefined; };
            peticion.result.onversionchange = () => { peticion.result.close(); abierta = undefined; };
            bien(peticion.result);
        };
        peticion.onerror = () => { abierta = undefined; mal(peticion.error); };
    });
    return abierta;
}

export const pide = (peticion) => new Promise((bien, mal) => {
    peticion.onsuccess = () => bien(peticion.result);
    peticion.onerror = () => mal(peticion.error);
});

/**
 * Hace algo dentro de una transacción, espera a que quede escrito y devuelve lo que devuelva. Si falla, no se guarda nada.
 * hace(tabla, nube) solo puede esperar a pide(): con cualquier otra espera, la transacción se cierra sola.
 */
export async function transaccion(modo, hace) {
    const t = (await abre()).transaction([TABLA, NUBE], modo);
    const escrito = new Promise((bien, mal) => {
        t.oncomplete = bien;
        t.onabort = () => mal(t.error);
    });
    escrito.catch(() => {});
    try {
        const resultado = await hace(t.objectStore(TABLA), t.objectStore(NUBE));
        await escrito;
        return resultado;
    } catch (e) {
        try {
            t.abort();
        } catch {
            // Ya se había cerrado
        }
        throw e;
    }
}

export const lista = () => transaccion('readonly', (tabla) => pide(tabla.getAll()));
export const busca = (id) => transaccion('readonly', (tabla) => pide(tabla.get(id)));

// ---------- Cambios de quien usa la aplicación ----------

let avisa = () => {};
// hace() se llama cada vez que hay algo nuevo que subir
export const alCambiar = (hace) => { avisa = hace; };

// Apunta que el personaje ha cambiado, si es de una cuenta
async function apunta(nube, id, campos) {
    const ficha = await pide(nube.get(id));
    if (ficha) nube.put({ ...ficha, ...campos, pendiente: ficha.pendiente + 1 });
}

export async function borra(id) {
    await transaccion('readwrite', async (tabla, nube) => {
        tabla.delete(id);
        await apunta(nube, id, { borrado: true });
    });
    avisa();
}

// Guarda personajes nuevos, todos o ninguno, y devuelve sus números
export async function anade(personajes) {
    const ids = await transaccion('readwrite', (tabla) => Promise.all(personajes.map((p) => {
        const sinId = { ...p };
        delete sinId.id;
        return pide(tabla.add(sinId));
    })));
    avisa();
    return ids;
}

/**
 * Lee un personaje, lo pasa por cambio(personaje) y lo guarda en la misma transacción: dos toques seguidos no se pisan.
 * cambio modifica el que recibe; lo que devuelva se devuelve junto a él.
 */
export async function cambia(id, cambio) {
    const hecho = await transaccion('readwrite', async (tabla, nube) => {
        const personaje = await pide(tabla.get(id));
        const extra = cambio(personaje);
        tabla.put(personaje);
        await apunta(nube, id);
        return { personaje, extra };
    });
    avisa();
    return hecho;
}

/**
 * Pide al navegador que no borre los datos cuando falte espacio. Lo decide él: suele aceptar si la aplicación está instalada.
 */
export const protege = async () => {
    try {
        return await navigator.storage.persisted() || await navigator.storage.persist();
    } catch {
        return false;
    }
};
