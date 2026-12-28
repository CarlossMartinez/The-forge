import { initializeApp } from 'firebase/app';
import {
    browserLocalPersistence, browserPopupRedirectResolver, deleteUser, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged,
    signInWithPopup, signOut,
} from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, getFirestore, orderBy, query, runTransaction, serverTimestamp, Timestamp, where } from 'firebase/firestore/lite';
import CONFIG from './firebase-config.js';

/**
 * Todo lo que habla con Firebase. Se carga solo si se va a usar una cuenta (ver nube.js).
 * Los personajes van en usuarios/{uid}/personajes/{clave}, con las reglas de movil/firebase/firestore.rules.
 */
const app = initializeApp(CONFIG);
const db = getFirestore(app);
let auth;

/**
 * Hay que llamarla antes que a las demás. conVentana: deja lista la ventana de Google al arrancar. Sin eso, en el móvil la
 * primera pulsación puede quedar bloqueada, pero a quien ya había entrado le haría esperar a la red para nada.
 */
export function prepara(conVentana) {
    auth = initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
        popupRedirectResolver: conVentana ? browserPopupRedirectResolver : undefined,
    });
    auth.languageCode = 'es';
}

export const alCambiarUsuario = (hace) => onAuthStateChanged(auth, (u) => hace(u && { uid: u.uid, correo: u.email }));

export const entraConGoogle = () => signInWithPopup(auth, new GoogleAuthProvider(), browserPopupRedirectResolver);
export const sal = () => signOut(auth);

const personajesDe = (uid) => collection(db, 'usuarios', uid, 'personajes');

export const remotoDe = (uid) => ({
    // Los que han cambiado después de ese momento (null: todos), del más antiguo al más nuevo
    async desde(momento) {
        const filtro = momento ? [where('cambiado', '>', new Timestamp(...momento))] : [];
        const { docs } = await getDocs(query(personajesDe(uid), ...filtro, orderBy('cambiado')));
        return docs.map((d) => {
            const datos = d.data();
            return { ...datos, clave: d.id, cambiado: [datos.cambiado.seconds, datos.cambiado.nanoseconds] };
        });
    },
    // Devuelve false, sin escribir, si la versión que hay no es la anterior a esta
    escribe: ({ clave, ...datos }) => runTransaction(db, async (t) => {
        const ref = doc(personajesDe(uid), clave);
        const actual = await t.get(ref);
        if (actual.exists() && actual.data().version !== datos.version - 1) return false;
        t.set(ref, { ...datos, cambiado: serverTimestamp() });
        return true;
    }),
});

// Firebase solo deja borrar la cuenta si se ha entrado hace poco. Se mira antes, para no quedarse a medias
export const haceMuchoQueEntro = () => Date.now() - Date.parse(auth.currentUser.metadata.lastSignInTime) > 4 * 60_000;

export async function borraCuenta() {
    const { docs } = await getDocs(personajesDe(auth.currentUser.uid));
    await Promise.all(docs.map((d) => deleteDoc(d.ref)));
    await deleteUser(auth.currentUser);
}
