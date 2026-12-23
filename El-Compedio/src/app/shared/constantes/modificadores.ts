/**
 * ? Lo que un elemento puede cambiar en la ficha. Tiene que coincidir con back-forge/app/Support/Modificadores.php,
 * ? que es quien lo valida y lo aplica.
 */
export type Escala = Record<string, number>;

export interface OpcionElegible {
  nombre: string,
  descripcion?: string,
  modificadores?: Modificador[],
}

export interface Modificador {
  tipo: string,
  objetivo?: string | null,
  valor?: number,
  escala?: Escala,
  nivel?: number,
  por_nivel?: boolean,
  primera?: boolean,
  recupera?: string,
  caracteristica?: string,
  // Solo en "elige"
  clave?: string,
  titulo?: string,
  que?: string,
  cantidad?: number,
  opciones?: string[] | OpcionElegible[],
}

export type Par = readonly [id: string, nombre: string];

export const CARACTERISTICAS: readonly Par[] = [
  ['STR', 'Fuerza'], ['DEX', 'Destreza'], ['CON', 'Constitución'], ['INT', 'Inteligencia'], ['WIS', 'Sabiduría'], ['CHA', 'Carisma'],
];

export const HABILIDADES: readonly Par[] = [
  ['acrobacias', 'Acrobacias'], ['arcanos', 'Arcanos'], ['atletismo', 'Atletismo'], ['engano', 'Engaño'], ['historia', 'Historia'],
  ['interpretacion', 'Interpretación'], ['intimidacion', 'Intimidación'], ['investigacion', 'Investigación'],
  ['juego_de_manos', 'Juego de Manos'], ['medicina', 'Medicina'], ['naturaleza', 'Naturaleza'], ['percepcion', 'Percepción'],
  ['perspicacia', 'Perspicacia'], ['persuasion', 'Persuasión'], ['religion', 'Religión'], ['sigilo', 'Sigilo'],
  ['supervivencia', 'Supervivencia'], ['trato_animales', 'Trato con Animales'],
];

export interface TipoModificador {
  id: string,
  nombre: string,
  // Entre qué se elige el objetivo; 'texto' es libre
  objetivos?: readonly Par[] | 'texto',
  ejemplo?: string,
  valor?: boolean,
}

const siempre = (nombre: string): Par => ['', nombre];

export const TIPOS: readonly TipoModificador[] = [
  { id: 'caracteristica', nombre: 'Suma a una característica', objetivos: CARACTERISTICAS, valor: true },
  { id: 'caracteristica_minima', nombre: 'Característica mínima', objetivos: CARACTERISTICAS, valor: true },
  { id: 'habilidad', nombre: 'Competencia en una habilidad', objetivos: HABILIDADES },
  { id: 'pericia', nombre: 'Pericia en una habilidad', objetivos: HABILIDADES },
  { id: 'salvacion', nombre: 'Competencia en una salvación', objetivos: CARACTERISTICAS },
  { id: 'competencia', nombre: 'Competencia con armas, armaduras o herramientas', objetivos: 'texto', ejemplo: 'Armas marciales' },
  { id: 'idioma', nombre: 'Idioma', objetivos: 'texto', ejemplo: 'Élfico' },
  { id: 'sentido', nombre: 'Sentido', objetivos: 'texto', ejemplo: 'Visión en la oscuridad 60 pies' },
  { id: 'resistencia', nombre: 'Resistencia a un daño', objetivos: 'texto', ejemplo: 'Fuego' },
  { id: 'velocidad_base', nombre: 'Velocidad base (pies)', valor: true },
  { id: 'velocidad', nombre: 'Suma a la velocidad', objetivos: [siempre('Siempre'), ['sin_armadura', 'Sin armadura'], ['sin_armadura_pesada', 'Sin armadura pesada']], valor: true },
  { id: 'ca', nombre: 'Suma a la CA', objetivos: [siempre('Siempre'), ['con_armadura', 'Con armadura'], ['sin_armadura', 'Sin armadura ni escudo']], valor: true },
  { id: 'ca_base', nombre: 'CA base sin armadura (+ Destreza)', objetivos: [siempre('Nada más'), ['CON', '+ Constitución'], ['WIS', '+ Sabiduría']], valor: true },
  { id: 'iniciativa', nombre: 'Suma a la iniciativa', valor: true },
  { id: 'pg_nivel', nombre: 'Puntos de golpe por nivel', valor: true },
  { id: 'ataque', nombre: 'Suma al ataque', objetivos: [siempre('Con cualquier arma'), ['cuerpo', 'Cuerpo a cuerpo'], ['distancia', 'A distancia']], valor: true },
  { id: 'dano', nombre: 'Suma al daño', objetivos: [siempre('Con cualquier arma'), ['cuerpo', 'Cuerpo a cuerpo'], ['distancia', 'A distancia'], ['una_mano', 'Con una sola arma a una mano']], valor: true },
  { id: 'desarmado', nombre: 'Dado del golpe sin armas (caras)', valor: true },
  { id: 'salvaciones', nombre: 'Suma a todas las salvaciones', objetivos: [siempre('El valor'), ...CARACTERISTICAS], valor: true },
  { id: 'conjuros', nombre: 'Suma a la CD y al ataque de conjuros', valor: true },
  { id: 'media_competencia', nombre: 'Media competencia en el resto de habilidades' },
  { id: 'recurso', nombre: 'Recurso que se gasta', objetivos: 'texto', ejemplo: 'Puntos de ki', valor: true },
  { id: 'elige', nombre: 'El jugador elige' },
];

export const ELEGIBLES: readonly Par[] = [
  ['habilidad', 'Habilidades'], ['pericia', 'Pericia'], ['caracteristica', 'Características'], ['salvacion', 'Salvaciones'],
  ['idioma', 'Idiomas'], ['competencia', 'Competencias'], ['opcion', 'Opciones con efecto propio'],
];

// "3" => 3 · "1:2, 5:3" => { 1: 2, 5: 3 } · null si no se entiende
export function leeEscala(texto: string): number | Escala | null {
  const limpio = texto.trim();
  if (/^-?\d+$/.test(limpio)) return Number(limpio);
  const escala: Escala = {};
  for (const tramo of limpio.split(',')) {
    const partes = /^\s*(\d{1,2})\s*:\s*(-?\d+)\s*$/.exec(tramo);
    if (!partes) return null;
    escala[partes[1]] = Number(partes[2]);
  }
  return escala;
}

export function escribeEscala(valor: number | Escala | null | undefined): string {
  if (valor === null || valor === undefined) return '';
  return typeof valor === 'number' ? String(valor) : Object.entries(valor).map(([nivel, n]) => `${nivel}:${n}`).join(', ');
}
