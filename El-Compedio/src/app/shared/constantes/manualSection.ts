export const manualSections = [
    'spells',
    'races',
    'subraces',
    'feats',
    'backgrounds',
    'classes',
    'subclasses',
    'items',
    'passives',
    'stats'
] as const; 

// * Tipo con los nombres de las secciones: 'spells' | 'races' | ...
export type ManualSection = typeof manualSections[number];
