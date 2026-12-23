import { useSyncExternalStore } from 'react';

/**
 * Instalar la aplicación, enterarse de que hay una versión nueva y ponerla.
 */
let estado = { puedeInstalar: false, hayVersion: false };
let invitacion = null;
let nueva = null;
const oyentes = new Set();

function cambia(campos) {
    estado = { ...estado, ...campos };
    oyentes.forEach((avisa) => avisa());
}

export const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// El iPad se presenta como un Mac, pero con pantalla táctil
export const esIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export const useInstalacion = () => useSyncExternalStore((avisa) => {
    oyentes.add(avisa);
    return () => oyentes.delete(avisa);
}, () => estado);

export async function instala() {
    await invitacion?.prompt();
    invitacion = null;
    cambia({ puedeInstalar: false });
}

export function ponVersionNueva() {
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    nueva.postMessage('actualiza');
}

export function arranca() {
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        invitacion = e;
        cambia({ puedeInstalar: true });
    });
    window.addEventListener('appinstalled', () => cambia({ puedeInstalar: false }));

    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    window.addEventListener('load', async () => {
        try {
            const registro = await navigator.serviceWorker.register('./sw.js');
            const mira = (trabajador) => {
                // Sin controlador es la primera vez: no hay nada que cambiar
                if (trabajador?.state !== 'installed' || !navigator.serviceWorker.controller) return;
                nueva = trabajador;
                cambia({ hayVersion: true });
            };
            mira(registro.waiting);
            registro.addEventListener('updatefound', () => {
                const trabajador = registro.installing;
                trabajador?.addEventListener('statechange', () => mira(trabajador));
            });
            // Instalada puede pasar días abierta: se mira al volver a ella
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') registro.update().catch(() => {});
            });
        } catch (e) {
            console.error('No se ha podido preparar el uso sin conexión', e);
        }
    });
}
