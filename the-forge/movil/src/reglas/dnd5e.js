// Tablas generales de D&D 5e (manual de 2014). Es la misma lógica que back-forge/app/Support/Dnd5e.php

export const NIVEL_MAXIMO = 20;
export const CARACTERISTICA_MAXIMA = 20;

// Experiencia necesaria para tener cada nivel. El 0 no se usa: así EXPERIENCIA[1] es la del nivel 1
export const EXPERIENCIA = [
    0, 0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
    85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
];

// Espacios de conjuro por nivel de lanzador (desde el 1): [nivel 1, nivel 2...]
const ESPACIOS = [
    [], [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2],
    [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1],
    [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
    [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

const DIVISOR = { full: 1, half: 2, third: 3 };

export const entre = (a, b) => Math.trunc(a / b);
export const suma = (lista) => lista.reduce((total, n) => total + n, 0);

// Valor de una tabla por escalones: {"1": 3, "4": 4} da 3 del nivel 1 al 3 y 4 desde el 4
export function escalon(tabla, nivel, porDefecto = 0) {
    const alcanzados = Object.keys(tabla).map(Number).filter((desde) => desde <= nivel);
    return alcanzados.length ? tabla[Math.max(...alcanzados)] : porDefecto;
}

// Magia de pacto (brujo): espacios que tiene y de qué nivel son. Se recuperan con un descanso corto
export const pacto = (nivel) => ({
    total: escalon({ 1: 1, 2: 2, 11: 3, 17: 4 }, nivel),
    nivel: Math.min(5, entre(Math.max(nivel, 1) + 1, 2)),
});

export const competencia = (nivel) => 2 + entre(Math.max(nivel, 1) - 1, 4);
export const modificador = (valor) => Math.floor((valor - 10) / 2);
// "Wisdom" y "WIS" => WIS
export const siglasDe = (caracteristica) => caracteristica.slice(0, 3).toUpperCase();

/**
 * Con una sola clase lanzadora se usa su tabla (redondea hacia arriba); con varias, las de multiclase
 * (suma los niveles redondeando hacia abajo).
 * lanzadores: [[tipo (full, half, third o null), nivel en la clase], ...] => { [nivel de conjuro]: espacios }
 */
export function espacios(lanzadores) {
    const validos = lanzadores.filter(([tipo, nivel]) => DIVISOR[tipo] && nivel >= DIVISOR[tipo]);
    const nivel = validos.length === 1
        ? Math.ceil(validos[0][1] / DIVISOR[validos[0][0]])
        : suma(validos.map(([tipo, n]) => entre(n, DIVISOR[tipo])));

    return Object.fromEntries(ESPACIOS[Math.min(nivel, NIVEL_MAXIMO)].map((total, i) => [i + 1, total]));
}

export const nivelMaximoDeConjuro = (tipo, nivel) => (tipo === 'pact'
    ? pacto(nivel).nivel
    : Math.max(0, ...Object.keys(espacios([[tipo, nivel]])).map(Number)));

/**
 * Conjuros que se pueden tener preparados a la vez: modificador + nivel de clase (la mitad o un tercio en las que
 * lanzan a medias), mínimo 1. Antes de tener espacios no prepara ninguno.
 */
export const preparados = (tipo, nivel, mod) => (nivelMaximoDeConjuro(tipo, nivel)
    ? Math.max(1, mod + entre(nivel, DIVISOR[tipo] ?? 1))
    : 0);
