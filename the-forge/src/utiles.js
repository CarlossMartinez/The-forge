// Lo que comparten las pantallas del creador, la ficha y la subida de nivel

export const cajaCls = 'bg-panel border border-borde rounded-lg shadow-sm';
// En el móvil todo lo que se pulsa mide al menos 44px, y los campos llevan letra de 16px para que iOS no amplíe la página
export const inputCls = 'w-full bg-campo border border-borde-fuerte rounded px-3 py-2 text-sm max-md:min-h-11 max-md:text-base text-titulo placeholder:text-tenue outline-none focus:border-acento transition-colors';
export const selectCls = `${inputCls} cursor-pointer`;
export const botonCls = 'inline-flex items-center justify-center px-3 py-2 max-md:min-h-11 bg-campo border border-borde-fuerte rounded text-xs max-md:text-sm text-texto enabled:hover:border-acento-borde disabled:opacity-40 transition-colors';
export const botonPrincipalCls = 'inline-flex items-center justify-center px-4 py-2.5 max-md:min-h-11 bg-acento-solido text-sobre-acento rounded-lg text-sm font-semibold enabled:hover:bg-acento-solido-vivo disabled:opacity-40 transition-colors';
// Un enlace con el aspecto del botón principal (enabled: solo funciona en botones)
export const enlacePrincipalCls = botonPrincipalCls.replaceAll('enabled:hover:', 'hover:');

export const ALINEAMIENTOS = [
    'Legal Bueno', 'Neutral Bueno', 'Caótico Bueno',
    'Legal Neutral', 'Neutral', 'Caótico Neutral',
    'Legal Malvado', 'Neutral Malvado', 'Caótico Malvado',
];

export const DETALLES = [
    ['personalidad', 'Rasgos de personalidad'], ['ideales', 'Ideales'], ['vinculos', 'Vínculos'], ['defectos', 'Defectos'],
    ['apariencia', 'Apariencia'], ['historia', 'Historia'], ['notas', 'Notas'],
];

export const MONEDAS = [['ppt', 'Platino'], ['po', 'Oro'], ['pe', 'Electro'], ['pp', 'Plata'], ['pc', 'Cobre']];

export const conSigno = (n) => (n >= 0 ? `+${n}` : `${n}`);

// "1d8" y 3 => "1d8+3". Un daño fijo se suma directamente
export const conBono = (dano, bono) => (/d/.test(dano) ? `${dano}${bono ? conSigno(bono) : ''}` : `${Math.max(0, Number(dano) + bono)}`);

export const primerError = (e) =>
    Object.values(e.response?.data?.errors ?? {})[0]?.[0] ?? e.response?.data?.message ?? 'No se pudo conectar con el servidor.';

export const tiraDado = (caras) => Math.floor(Math.random() * caras) + 1;

// "2d6", "10d6+40", "5d4x10" => { total, dados: [..] }. veces multiplica los dados, no lo que se suma (críticos)
export function tiraFormula(formula, veces = 1) {
    const [suma, por = 1] = String(formula).split('x');
    const dados = [];
    let total = 0;
    for (const [, signo, n, caras] of suma.matchAll(/([+-]?)(\d*)(?:d(\d+))?/g)) {
        if (!n && !caras) continue;
        const tirados = caras ? Array.from({ length: (Number(n) || 1) * veces }, () => tiraDado(Number(caras))) : [];
        dados.push(...tirados);
        total += (signo === '-' ? -1 : 1) * (caras ? tirados.reduce((a, b) => a + b, 0) : Number(n));
    }
    return { total: total * Number(por), dados };
}

const CARACTERISTICAS = { STR: 'Fuerza', DEX: 'Destreza', CON: 'Constitución', INT: 'Inteligencia', WIS: 'Sabiduría', CHA: 'Carisma' };

// El manual las trae en inglés: "Strength" => Fuerza. Las de otros manuales se quedan como estén
export const nombreDeCaracteristica = (nombre) => CARACTERISTICAS[nombre.slice(0, 3).toUpperCase()] ?? nombre;

// Lo que tira un conjuro, en una línea y sin los números del personaje: "ataque a distancia · 1d10 fuego"
export function resumenDeConjuro(datos) {
    if (!datos) return '';
    return [
        datos.ataque && (datos.ataque === 'cuerpo' ? 'ataque cuerpo a cuerpo' : 'ataque a distancia'),
        datos.salvacion && `salvación de ${CARACTERISTICAS[datos.salvacion]}`,
        datos.dano && [datos.dano, datos.tipo_dano].filter(Boolean).join(' '),
        datos.cura && `cura ${datos.cura}`,
    ].filter(Boolean).join(' · ');
}

// Para buscar sin tener en cuenta mayúsculas ni tildes
export const normaliza = (texto) => (texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const nivelDeConjuro = (nivel) => (nivel === 0 ? 'Truco' : `Nivel ${nivel}`);

// Con qué clase va cada conjuro del personaje y si puede lanzarlo ya: { [id]: { clase_id, tipo, listo } }
export const grimorioDe = (pj) => Object.fromEntries(pj.ficha.grimorio.map((g) => [g.id, g]));

export const nombreClases = (pj) => (pj.clases ?? []).map((c) => `${c.name} ${c.level ?? ''}`.trim()).join(' / ');
