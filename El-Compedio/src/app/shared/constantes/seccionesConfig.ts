import { ManualSection } from './manualSection';

/**
 * ? Aquí describo cada sección del manual para poder pintar los formularios de forma genérica.
 * ? Así no hace falta un componente por cada tabla: el editor lee esta config y monta el form.
 * ? Los campos y validaciones salen de back-forge/app/Http/Requests/Store*Request.php
 * ? y los tamaños máximos de las migraciones (name 50, description 1000...).
 */

export type TipoCampo = 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'relacion';

export interface CampoSeccion {
    key: string,
    label: string,
    tipo: TipoCampo,
    requerido?: boolean,
    maxLength?: number,
    min?: number,
    max?: number,
    // Para tipo 'select': valores permitidos por el back
    opciones?: readonly (string | number)[],
    // Para tipo 'relacion': de qué sección saco las opciones (subraza -> raza)
    relacion?: ManualSection,
    // Por defecto las opciones son del MISMO manual. Con true también valen las de otros manuales (subclase -> clase)
    otrosManuales?: boolean,
}

export interface SeccionConfig {
    titulo: string,
    singular: string,
    campos: CampoSeccion[],
}

// Campos que comparten todas las tablas
const NOMBRE: CampoSeccion = { key: 'name', label: 'Nombre', tipo: 'text', requerido: true, maxLength: 50 };
const DESCRIPCION: CampoSeccion = { key: 'description', label: 'Descripción', tipo: 'textarea', requerido: true, maxLength: 1000 };

export const seccionesConfig: Record<ManualSection, SeccionConfig> = {
    classes: {
        titulo: 'Clases',
        singular: 'clase',
        campos: [
            NOMBRE,
            DESCRIPCION,
            { key: 'hit_die', label: 'Dado de golpe', tipo: 'select', requerido: true, opciones: [4, 6, 8, 10, 12] },
            { key: 'spellcaster', label: 'Lanza conjuros', tipo: 'boolean' },
            { key: 'spellcasting_ability', label: 'Característica de conjuros', tipo: 'select', opciones: ['INT', 'WIS', 'CHA'] },
        ],
    },
    subclasses: {
        titulo: 'Subclases',
        singular: 'subclase',
        campos: [
            NOMBRE,
            DESCRIPCION,
            { key: 'clase_id', label: 'Clase', tipo: 'relacion', requerido: true, relacion: 'classes', otrosManuales: true },
        ],
    },
    races: {
        titulo: 'Razas',
        singular: 'raza',
        campos: [NOMBRE, DESCRIPCION],
    },
    subraces: {
        titulo: 'Subrazas',
        singular: 'subraza',
        campos: [
            NOMBRE,
            DESCRIPCION,
            { key: 'race_id', label: 'Raza', tipo: 'relacion', requerido: true, relacion: 'races' },
        ],
    },
    spells: {
        titulo: 'Conjuros',
        singular: 'conjuro',
        campos: [
            NOMBRE,
            DESCRIPCION,
            { key: 'level', label: 'Nivel (0 = truco)', tipo: 'number', requerido: true, min: 0, max: 9 },
            { key: 'school', label: 'Escuela', tipo: 'text', requerido: true, maxLength: 50 },
            { key: 'casting_time', label: 'Tiempo de lanzamiento', tipo: 'text', requerido: true, maxLength: 50 },
            { key: 'duration', label: 'Duración', tipo: 'text', requerido: true, maxLength: 50 },
            { key: 'range', label: 'Alcance', tipo: 'text', requerido: true, maxLength: 50 },
            { key: 'components', label: 'Componentes', tipo: 'text', requerido: true, maxLength: 100 },
        ],
    },
    items: {
        titulo: 'Objetos',
        singular: 'objeto',
        campos: [
            NOMBRE,
            DESCRIPCION,
            { key: 'type', label: 'Tipo', tipo: 'text', requerido: true, maxLength: 50 },
            { key: 'rarity', label: 'Rareza', tipo: 'select', requerido: true, opciones: ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact'] },
            { key: 'weight', label: 'Peso', tipo: 'number', min: 0 },
            { key: 'value', label: 'Valor', tipo: 'number', min: 0 },
        ],
    },
    feats: { titulo: 'Dotes', singular: 'dote', campos: [NOMBRE, DESCRIPCION] },
    backgrounds: { titulo: 'Trasfondos', singular: 'trasfondo', campos: [NOMBRE, DESCRIPCION] },
    passives: { titulo: 'Pasivas', singular: 'pasiva', campos: [NOMBRE, DESCRIPCION] },
    stats: { titulo: 'Características', singular: 'característica', campos: [NOMBRE, DESCRIPCION] },
};

// ? Orden en el que se muestran en el editor: primero lo que tiene dependencias (clase antes que subclase)
export const ordenSecciones: ManualSection[] = [
    'classes', 'subclasses', 'races', 'subraces', 'spells', 'items', 'feats', 'backgrounds', 'passives', 'stats',
];
