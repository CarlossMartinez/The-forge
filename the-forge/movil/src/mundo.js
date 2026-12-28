/**
 * The Forge tiene dos apartados, cada uno con su manual y sus personajes: D&D y Dragon Ball. Se elige al arrancar, así que
 * cambiar de uno a otro vuelve a cargar la aplicación (sin conexión también, porque está guardada entera).
 */
export const MUNDOS = {
    dnd: { nombre: 'D&D', personaje: 'mi personaje de D&D' },
    dragonball: { nombre: 'Dragon Ball', personaje: 'mi personaje de Dragon Ball' },
};

const CLAVE = 'the-forge-apartado';
const POR_LEER = 'the-forge-por-importar';

function guardado() {
    try {
        return localStorage.getItem(CLAVE);
    } catch {
        return null;
    }
}

export const MUNDO = Object.hasOwn(MUNDOS, guardado() ?? '') ? guardado() : 'dnd';

// Los manuales de D&D son los 1.x y los de Dragon Ball, los 2.x. Sin versión, se toma por uno de este apartado
export const mundoDe = (version) => ({ 1: 'dnd', 2: 'dragonball' }[/^(\d+)\./.exec(version ?? '')?.[1]] ?? MUNDO);

// ruta: lo que va detrás de «#»; sin ella, se queda en la misma pantalla. Devuelve false si el navegador no deja guardar en qué apartado se está
export function cambiaMundo(mundo, ruta) {
    try {
        localStorage.setItem(CLAVE, mundo);
        if (guardado() !== mundo) return false;
        if (ruta) window.history.replaceState(null, '', `#${ruta}`);
        window.location.reload();
        return true;
    } catch {
        return false;
    }
}

// Un archivo de copia que hay que terminar de leer en el otro apartado
export function dejaPorLeer(texto) {
    try {
        sessionStorage.setItem(POR_LEER, texto);
        return true;
    } catch {
        return false;
    }
}

export function recogePorLeer() {
    try {
        const texto = sessionStorage.getItem(POR_LEER);
        sessionStorage.removeItem(POR_LEER);
        return texto;
    } catch {
        return null;
    }
}
