import { ManualSection } from './manualSection';
import { CARACTERISTICAS } from './modificadores';

/**
 * ? Aquí describo cada sección del manual para poder pintar los formularios de forma genérica.
 * ? Así no hace falta un componente por cada tabla: el editor lee esta config y monta el form.
 * ? Los campos y validaciones salen de back-forge/app/Http/Requests/Store*Request.php
 * ? y los tamaños máximos de las migraciones (name 50...).
 */

export type TipoCampo = 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'relacion'
    // Solo en "avanzados"
    | 'escala' | 'lista' | 'modificadores' | 'rasgos' | 'clases';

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

/**
 * ? Lo que un elemento cambia en la ficha del personaje. La key puede ser "grupo.campo" cuando el back
 * ? lo guarda dentro de un JSON (datos del objeto, progresión de la clase).
 */
export interface CampoAvanzado extends CampoSeccion {
    ayuda?: string,
    // Nombre visible de cada opción de un select
    etiquetas?: Record<string, string>,
}

export interface SeccionConfig {
    titulo: string,
    singular: string,
    campos: CampoSeccion[],
    avanzados?: CampoAvanzado[],
}

// Campos que comparten todas las tablas
const NOMBRE: CampoSeccion = { key: 'name', label: 'Nombre', tipo: 'text', requerido: true, maxLength: 50 };
const DESCRIPCION: CampoSeccion = { key: 'description', label: 'Descripción', tipo: 'textarea', requerido: true, maxLength: 5000 };

const MODIFICADORES: CampoAvanzado = { key: 'modificadores', label: 'Efectos en la ficha', tipo: 'modificadores' };
const RASGOS: CampoAvanzado = { key: 'rasgos', label: 'Rasgos que da', tipo: 'rasgos', ayuda: 'Se eligen entre las pasivas de este manual.' };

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
        avanzados: [
            { key: 'progression.caster', label: 'Progresión de conjuros', tipo: 'select', opciones: ['full', 'half', 'third', 'pact'], etiquetas: { full: 'Completa (mago)', half: 'Media (paladín)', third: 'Un tercio', pact: 'Magia de pacto (brujo)' } },
            { key: 'progression.spell_mode', label: 'Cómo tiene los conjuros', tipo: 'select', opciones: ['prepared', 'known', 'spellbook'], etiquetas: { prepared: 'Los prepara de toda su lista', known: 'Conoce un número fijo', spellbook: 'Libro de conjuros' }, ayuda: 'Quien prepara puede tener a la vez tantos como su característica más su nivel (la mitad del nivel si la progresión es media).' },
            { key: 'progression.cantrips', label: 'Trucos conocidos por nivel', tipo: 'escala', ayuda: 'Por ejemplo 1:3, 4:4, 10:5. Vacío: sin límite.' },
            { key: 'progression.spells', label: 'Conjuros conocidos por nivel', tipo: 'escala', ayuda: 'Por ejemplo 1:2, 2:3, 3:4. Vacío: sin límite.' },
            { key: 'progression.subclass_level', label: 'Nivel en el que elige subclase', tipo: 'number', min: 1, max: 20 },
            { key: 'progression.oro', label: 'Dinero inicial', tipo: 'text', maxLength: 10, ayuda: 'Por ejemplo 5d4x10.' },
            RASGOS, MODIFICADORES,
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
        avanzados: [RASGOS, MODIFICADORES],
    },
    races: {
        titulo: 'Razas',
        singular: 'raza',
        campos: [NOMBRE, DESCRIPCION],
        avanzados: [RASGOS, MODIFICADORES],
    },
    subraces: {
        titulo: 'Subrazas',
        singular: 'subraza',
        campos: [
            NOMBRE,
            DESCRIPCION,
            { key: 'race_id', label: 'Raza', tipo: 'relacion', requerido: true, relacion: 'races' },
        ],
        avanzados: [RASGOS, MODIFICADORES],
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
        // Los mismos campos que valida back-forge/app/Support/TiradaDeConjuro.php
        avanzados: [
            { key: 'datos.ataque', label: 'Tirada de ataque', tipo: 'select', opciones: ['distancia', 'cuerpo'], etiquetas: { distancia: 'Ataque de conjuro a distancia', cuerpo: 'Ataque de conjuro cuerpo a cuerpo' }, ayuda: 'El bono lo calcula la ficha de cada personaje.' },
            { key: 'datos.salvacion', label: 'Salvación del objetivo', tipo: 'select', opciones: ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'], etiquetas: Object.fromEntries(CARACTERISTICAS) },
            { key: 'datos.mitad', label: 'Si supera la salvación recibe la mitad del daño', tipo: 'boolean' },
            { key: 'datos.dano', label: 'Daño', tipo: 'text', maxLength: 20, ayuda: 'Por ejemplo 1d10, 8d6 o 10d6+40.' },
            { key: 'datos.tipo_dano', label: 'Tipo de daño', tipo: 'text', maxLength: 30 },
            { key: 'datos.dano2', label: 'Segundo daño', tipo: 'text', maxLength: 20, ayuda: 'Solo si hace dos tipos de daño a la vez.' },
            { key: 'datos.tipo_dano2', label: 'Tipo del segundo daño', tipo: 'text', maxLength: 30 },
            { key: 'datos.cura', label: 'Curación', tipo: 'text', maxLength: 20, ayuda: 'Por ejemplo 1d8.' },
            { key: 'datos.suma_mod', label: 'Suma la característica de lanzamiento al daño o a la curación', tipo: 'boolean' },
            { key: 'datos.rayos', label: 'Rayos o proyectiles', tipo: 'number', min: 1, max: 20, ayuda: 'Cada uno se tira por separado. Vacío: uno.' },
            { key: 'datos.escala', label: 'Qué crece en los niveles 5, 11 y 17 (trucos)', tipo: 'select', opciones: ['dano', 'rayos'], etiquetas: { dano: 'Los dados de daño', rayos: 'El número de rayos' } },
            { key: 'datos.por_nivel', label: 'Dados de más con un espacio mayor', tipo: 'text', maxLength: 20, ayuda: 'Por ejemplo 1d6 por cada nivel de más.' },
            { key: 'datos.cada', label: 'Cada cuántos niveles se añaden esos dados', tipo: 'number', min: 1, max: 9, ayuda: 'Vacío: en cada nivel.' },
            { key: 'datos.rayos_por_nivel', label: 'Rayos de más por cada nivel de espacio', tipo: 'number', min: 0, max: 10 },
            { key: 'clases', label: 'Clases que lo pueden aprender', tipo: 'clases' },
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
        avanzados: [
            { key: 'datos.dano', label: 'Daño', tipo: 'text', maxLength: 6, ayuda: 'Solo en las armas. Por ejemplo 1d8.' },
            { key: 'datos.versatil', label: 'Daño a dos manos', tipo: 'text', maxLength: 6 },
            { key: 'datos.tipo_dano', label: 'Tipo de daño', tipo: 'text', maxLength: 30 },
            { key: 'datos.categoria', label: 'Categoría del arma', tipo: 'select', opciones: ['sencillas', 'marciales'], etiquetas: { sencillas: 'Sencilla', marciales: 'Marcial' } },
            { key: 'datos.distancia', label: 'Es un arma a distancia', tipo: 'boolean' },
            { key: 'datos.alcance', label: 'Alcance', tipo: 'text', maxLength: 50 },
            { key: 'datos.propiedades', label: 'Propiedades', tipo: 'lista', ayuda: 'Separadas por comas. Sutil, Ligera y A dos manos cambian las cuentas.' },
            { key: 'datos.armadura', label: 'Tipo de armadura', tipo: 'select', opciones: ['ligera', 'intermedia', 'pesada', 'escudo'], etiquetas: { ligera: 'Ligera', intermedia: 'Intermedia', pesada: 'Pesada', escudo: 'Escudo' } },
            { key: 'datos.ca', label: 'CA de la armadura', tipo: 'number', min: 0, max: 30 },
            { key: 'datos.desventaja_sigilo', label: 'Da desventaja en Sigilo', tipo: 'boolean' },
            { key: 'datos.bono', label: 'Mejora mágica', tipo: 'number', min: -10, max: 10 },
            { key: 'datos.sintonizacion', label: 'Requiere sintonización', tipo: 'boolean' },
            MODIFICADORES,
        ],
    },
    feats: { titulo: 'Dotes', singular: 'dote', campos: [NOMBRE, DESCRIPCION], avanzados: [MODIFICADORES] },
    backgrounds: { titulo: 'Trasfondos', singular: 'trasfondo', campos: [NOMBRE, DESCRIPCION], avanzados: [{ key: 'datos.oro', label: 'Oro inicial', tipo: 'number', min: 0 }, MODIFICADORES] },
    passives: { titulo: 'Pasivas', singular: 'pasiva', campos: [NOMBRE, DESCRIPCION], avanzados: [MODIFICADORES] },
    stats: { titulo: 'Características', singular: 'característica', campos: [NOMBRE, DESCRIPCION] },
};

// ? Orden en el que se muestran en el editor: primero lo que tiene dependencias (clase antes que subclase)
export const ordenSecciones: ManualSection[] = [
    'classes', 'subclasses', 'races', 'subraces', 'spells', 'items', 'feats', 'backgrounds', 'passives', 'stats',
];
