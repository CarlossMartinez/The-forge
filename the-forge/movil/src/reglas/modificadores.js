import { escalon } from './dnd5e.js';

// Nombres de lo que cambian los modificadores. Es la misma lista que back-forge/app/Support/Modificadores.php

// clave => [nombre, característica]
export const HABILIDADES = {
    acrobacias: ['Acrobacias', 'DEX'],
    arcanos: ['Arcanos', 'INT'],
    atletismo: ['Atletismo', 'STR'],
    engano: ['Engaño', 'CHA'],
    historia: ['Historia', 'INT'],
    interpretacion: ['Interpretación', 'CHA'],
    intimidacion: ['Intimidación', 'CHA'],
    investigacion: ['Investigación', 'INT'],
    juego_de_manos: ['Juego de Manos', 'DEX'],
    medicina: ['Medicina', 'WIS'],
    naturaleza: ['Naturaleza', 'INT'],
    percepcion: ['Percepción', 'WIS'],
    perspicacia: ['Perspicacia', 'WIS'],
    persuasion: ['Persuasión', 'CHA'],
    religion: ['Religión', 'INT'],
    sigilo: ['Sigilo', 'DEX'],
    supervivencia: ['Supervivencia', 'WIS'],
    trato_animales: ['Trato con Animales', 'WIS'],
};

export const CARACTERISTICAS = {
    STR: 'Fuerza', DEX: 'Destreza', CON: 'Constitución', INT: 'Inteligencia', WIS: 'Sabiduría', CHA: 'Carisma',
};

export function valorDe(m, nivel) {
    if (m.por_nivel) return nivel * (m.valor ?? 1);
    return m.escala ? escalon(m.escala, nivel) : m.valor ?? 0;
}
