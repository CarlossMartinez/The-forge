// Lo que comparten las pantallas del creador, la ficha y la subida de nivel

export const cajaCls = 'bg-stone-900 border border-stone-800 rounded';
export const inputCls = 'w-full bg-stone-900 border border-stone-700 rounded px-3 py-2 text-sm text-stone-100 outline-none focus:border-amber-600 transition-colors';
export const selectCls = `${inputCls} cursor-pointer`;
export const botonCls = 'px-3 py-2 border border-stone-700 rounded text-xs text-stone-200 enabled:hover:border-amber-700 disabled:opacity-40 transition-colors';
export const botonPrincipalCls = 'px-4 py-2.5 border border-amber-700 text-amber-600 rounded-lg text-sm font-medium enabled:hover:bg-amber-700 enabled:hover:text-black disabled:opacity-40 transition-colors';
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

// "2d6" => { total, dados: [..] }. Sin dados ("1") devuelve el número
export function tiraFormula(formula, veces = 1) {
    const partes = /^(\d*)d(\d+)(?:x(\d+))?$/.exec(formula);
    if (!partes) return { total: Number(formula) || 0, dados: [] };
    const dados = Array.from({ length: (Number(partes[1]) || 1) * veces }, () => tiraDado(Number(partes[2])));
    return { total: dados.reduce((a, b) => a + b, 0) * (Number(partes[3]) || 1), dados };
}

// Para buscar sin tener en cuenta mayúsculas ni tildes
export const normaliza = (texto) => (texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const nivelDeConjuro = (nivel) => (nivel === 0 ? 'Truco' : `Nivel ${nivel}`);

export const nombreClases = (pj) => (pj.clases ?? []).map((c) => `${c.name} ${c.level ?? ''}`.trim()).join(' / ');
