import { entre, escalon } from './dnd5e.js';

// Lo que tira un conjuro. Es la misma lógica que back-forge/app/Support/TiradaDeConjuro.php, donde se explica cada campo

// "10d6+40" => { 6: 10, 0: 40 }: cuántos dados de cada tipo, y en 0 lo que se suma sin tirar
function partesDe(formula, veces = 1) {
    const partes = new Map([[0, 0]]);
    for (const trozo of formula.split('+')) {
        const [n, caras = 0] = trozo.split('d').map(Number);
        partes.set(caras, (partes.get(caras) ?? 0) + n * (caras ? veces : 1));
    }
    return partes;
}

function texto(partes) {
    const fijo = partes.get(0);
    const dados = [...partes].filter(([caras, n]) => caras && n).map(([caras, n]) => `${n}d${caras}`).join('+');
    if (!dados) return String(Math.max(0, fijo));
    return dados + (fijo ? (fijo > 0 ? `+${fijo}` : fijo) : '');
}

function conEspacio(datos, deMas, nivelPersonaje, mod) {
    const pasos = entre(deMas, Math.max(1, datos.cada ?? 1));
    const crece = escalon({ 1: 1, 5: 2, 11: 3, 17: 4 }, nivelPersonaje);
    const principal = datos.dano ? 'dano' : 'cura';

    const formula = (clave) => {
        if (!datos[clave]) return null;
        const partes = partesDe(datos[clave], datos.escala === 'dano' ? crece : 1);
        if (clave === principal) {
            for (const [caras, n] of partesDe(datos.por_nivel || '0')) partes.set(caras, (partes.get(caras) ?? 0) + n * pasos);
            if (datos.suma_mod) partes.set(0, partes.get(0) + mod);
        }
        return texto(partes);
    };

    return {
        rayos: (datos.rayos || 1) * (datos.escala === 'rayos' ? crece : 1) + (datos.rayos_por_nivel ?? 0) * deMas,
        dano: formula('dano'), dano2: formula('dano2'), cura: formula('cura'),
    };
}

// Lo que se tira al lanzarlo con un espacio de cada nivel de la lista
export function opcionesDeTirada(datos, nivelConjuro, niveles, nivelPersonaje, mod) {
    // Si gastar más no cambia la tirada basta con el espacio más bajo
    const distintos = datos.por_nivel || datos.rayos_por_nivel ? niveles : [Math.min(...niveles)];
    return distintos.map((nivel) => ({ nivel, ...conEspacio(datos, nivel - nivelConjuro, nivelPersonaje, mod) }));
}
