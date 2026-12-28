import { useSyncExternalStore } from 'react';
import * as almacen from './almacen.js';
import { comparaVersiones } from './compartir.js';
import CONFIG from './firebase-config.js';
import { mundoDe } from './mundo.js';
import { VERSIONES } from './reglas/manual.js';
import { adopta, cuenta, desvincula, quita, sincroniza, VersionNueva } from './sincroniza.js';

/**
 * La cuenta, que es opcional: quién ha entrado y si sus personajes están guardados en ella.
 */
export const HAY_CUENTAS = Boolean(CONFIG);

// Si se ha entrado alguna vez. Sin esto no hace falta ni cargar Firebase
const CLAVE = 'the-forge-cuenta';
const recuerda = (si) => {
    try {
        if (si) localStorage.setItem(CLAVE, '1');
        else localStorage.removeItem(CLAVE);
    } catch {
        // Sin sitio donde apuntarlo, habrá que abrir Cuenta para volver a conectar
    }
};
const habiaEntrado = () => {
    try {
        return localStorage.getItem(CLAVE) === '1';
    } catch {
        return false;
    }
};

// usuario: undefined mientras no se sabe, null si no ha entrado. cambios: cuántas veces ha llegado algo de otro dispositivo
let estado = { usuario: HAY_CUENTAS && habiaEntrado() ? undefined : null, guardando: false, pendientes: 0, ajenos: 0, error: '', cambios: 0 };
const oyentes = new Set();
function cambia(campos) {
    estado = { ...estado, ...campos };
    oyentes.forEach((avisa) => avisa());
}
export const useNube = () => useSyncExternalStore((avisa) => {
    oyentes.add(avisa);
    return () => oyentes.delete(avisa);
}, () => estado);

const MENSAJES = {
    'auth/too-many-requests': 'Demasiados intentos seguidos. Espera unos minutos y vuelve a probar.',
    'auth/popup-blocked': 'El navegador ha bloqueado la ventana de Google. Vuelve a pulsar el botón y, si sigue igual, permite las ventanas emergentes para esta página.',
    'auth/network-request-failed': 'No hay conexión. Inténtalo cuando la tengas.',
    'auth/user-disabled': 'Esta cuenta está desactivada.',
    'auth/unauthorized-domain': 'Firebase no admite entrar desde esta dirección. Falta añadirla en Authentication > Settings > Authorized domains.',
    'auth/operation-not-allowed': 'Falta activar Google en Firebase: Authentication > Sign-in method.',
    'auth/configuration-not-found': 'Falta activar Authentication en Firebase.',
    'permission-denied': 'Firebase no deja guardar en la cuenta. Falta publicar las reglas de Firestore.',
    'not-found': 'Falta crear la base de datos de Firestore en Firebase.',
    'resource-exhausted': 'Hoy se ha llegado al límite gratuito de la nube. Tus cambios siguen en este dispositivo y se subirán más adelante.',
};
const SIN_CONEXION = 'Sin conexión con tu cuenta. Tus cambios siguen en este dispositivo y se subirán cuando vuelva.';

// Cerrar la ventana de Google sin elegir cuenta no es un fallo
export function motivo(e) {
    if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) return '';
    if (e instanceof VersionNueva) return 'En tu cuenta hay personajes hechos con una versión más nueva. Actualiza la aplicación para verlos.';
    console.error(e);
    return MENSAJES[e.code] ?? 'Algo ha fallado con tu cuenta. Inténtalo otra vez.';
}
const motivoAlGuardar = (e) => (!navigator.onLine || ['unavailable', 'unknown', 'deadline-exceeded'].includes(e.code) ? SIN_CONEXION : motivo(e));

// ---------- Guardar en la cuenta ----------

const admite = (p) => !p.manual || comparaVersiones(p.manual, VERSIONES[mundoDe(p.manual)]) <= 0;

let firebase;
let enCurso = null;
let otraVez = false;
let espera;

// Con la aplicación abierta en dos pestañas, de una en una
const deUnaEnUna = (hace) => (navigator.locks ? navigator.locks.request('the-forge-nube', hace) : hace());

async function guardaTodo() {
    const { uid } = estado.usuario;
    const sigue = () => estado.usuario?.uid === uid;
    cambia({ guardando: true });
    let error = '';
    let cambiado = false;
    try {
        const { remotoDe } = await firebase;
        cambiado = await deUnaEnUna(() => sigue() && sincroniza(almacen, remotoDe(uid), uid, admite));
    } catch (e) {
        error = motivoAlGuardar(e);
    }
    if (!sigue()) return;
    cambia({ guardando: false, error, ...await cuenta(almacen, uid), cambios: estado.cambios + (cambiado ? 1 : 0) });
}

// Si ya se está guardando, al acabar se repite una vez
export function guarda() {
    clearTimeout(espera);
    if (!estado.usuario) return Promise.resolve();
    if (enCurso) {
        otraVez = true;
        return enCurso;
    }
    enCurso = (async () => {
        do {
            otraVez = false;
            await guardaTodo();
        } while (otraVez && estado.usuario);
    })().catch(console.error).finally(() => {
        enCurso = null;
        cambia({ guardando: false });
    });
    return enCurso;
}

// ---------- La cuenta ----------

// Carga Firebase la primera vez que hace falta
export function conecta() {
    firebase ??= import('./firebase.js').then((f) => {
        f.prepara(!habiaEntrado());
        f.alCambiarUsuario((usuario) => {
            const antes = estado.usuario?.uid;
            recuerda(usuario);
            if (usuario?.uid === antes && estado.usuario !== undefined) return;
            cambia({ usuario, error: '', pendientes: 0, ajenos: 0 });
            if (usuario) {
                almacen.protege();
                guarda();
            }
        });
        return f;
    }).catch((e) => {
        firebase = undefined;
        cambia({ usuario: null });
        throw e;
    });
    return firebase;
}

export const entraConGoogle = async () => (await conecta()).entraConGoogle();

// Espera a lo que se esté guardando y cierra la sesión. limpiando: quita además sus personajes de este dispositivo
export async function sal(limpiando) {
    const { uid } = estado.usuario;
    if (limpiando) {
        await guarda();
        if ((await cuenta(almacen, uid)).pendientes) return false;
    }
    await (await firebase).sal();
    if (limpiando) await quita(almacen, uid);
    return true;
}

export async function anadeAjenos() {
    await adopta(almacen, estado.usuario.uid);
    await guarda();
}

// Borra la cuenta y lo que hay en ella. Los personajes de este dispositivo se quedan. Devuelve false si antes hay que volver a entrar
export async function borraCuenta() {
    const f = await firebase;
    if (f.haceMuchoQueEntro()) return false;
    const { uid } = estado.usuario;
    await enCurso;
    await deUnaEnUna(async () => {
        await f.borraCuenta();
        await desvincula(almacen, uid);
    });
    return true;
}

export function arrancaNube() {
    if (!HAY_CUENTAS) return;
    almacen.alCambiar(() => {
        if (!estado.usuario) return;
        // En la partida se tocan muchas cosas seguidas: se suben juntas
        clearTimeout(espera);
        espera = setTimeout(guarda, 3000);
        if (!estado.pendientes) cambia({ pendientes: 1 });
    });
    window.addEventListener('online', guarda);
    // Al dejar la aplicación se sube lo que falte, y al volver se mira si hay algo de otro dispositivo
    document.addEventListener('visibilitychange', () => { if (!document.hidden || estado.pendientes) guarda(); });
    if (habiaEntrado()) conecta().catch(console.error);
}
