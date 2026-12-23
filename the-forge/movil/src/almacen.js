// Los personajes, guardados en este dispositivo (IndexedDB). Cada uno es un objeto como VACIO en reglas/personaje.js, con su id

const TABLA = 'personajes';
let abierta;

function abre() {
    abierta ??= new Promise((bien, mal) => {
        const peticion = indexedDB.open('the-forge', 1);
        peticion.onupgradeneeded = () => peticion.result.createObjectStore(TABLA, { keyPath: 'id', autoIncrement: true });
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

/**
 * Hace algo dentro de una transacción y espera a que quede escrito. usa(tabla, termina) apunta el resultado con termina().
 * Si usa() o algo de dentro falla, no se guarda nada.
 */
async function transaccion(modo, usa) {
    const db = await abre();
    return new Promise((bien, mal) => {
        const t = db.transaction(TABLA, modo);
        let resultado;
        let error;
        const seguro = (hace) => (...args) => {
            try {
                hace(...args);
            } catch (e) {
                error = e;
                t.abort();
            }
        };
        t.oncomplete = () => bien(resultado);
        t.onabort = () => mal(error ?? t.error);
        seguro(usa)(t.objectStore(TABLA), (r) => { resultado = r; }, seguro);
    });
}

const pide = (hace) => transaccion('readonly', (tabla, termina) => {
    const peticion = hace(tabla);
    peticion.onsuccess = () => termina(peticion.result);
});

export const lista = () => pide((tabla) => tabla.getAll());
export const busca = (id) => pide((tabla) => tabla.get(id));

export const borra = (id) => transaccion('readwrite', (tabla) => { tabla.delete(id); });

// Guarda personajes nuevos, todos o ninguno, y devuelve sus números
export const anade = (personajes) => transaccion('readwrite', (tabla, termina) => {
    const ids = [];
    personajes.forEach((p, i) => {
        const sinId = { ...p };
        delete sinId.id;
        tabla.add(sinId).onsuccess = (e) => { ids[i] = e.target.result; };
    });
    termina(ids);
});

/**
 * Lee un personaje, lo pasa por cambio(personaje) y lo guarda en la misma transacción: dos toques seguidos no se pisan.
 * cambio modifica el que recibe; lo que devuelva se devuelve junto a él.
 */
export const cambia = (id, cambio) => transaccion('readwrite', (tabla, termina, seguro) => {
    tabla.get(id).onsuccess = seguro((e) => {
        const personaje = e.target.result;
        const extra = cambio(personaje);
        tabla.put(personaje);
        termina({ personaje, extra });
    });
});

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
