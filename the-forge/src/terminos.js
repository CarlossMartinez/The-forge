/**
 * The Forge tiene dos apartados, cada uno con sus manuales y sus personajes. El de un personaje viene en pj.apartado.
 */
const DND = {
    nombre: 'D&D', inicio: '/dashboard', crear: '/nuevoPersonaje', nuevo: 'Nuevo aventurero', tuyos: 'Tus aventureros',
    raza: 'Raza', eligeRaza: 'Elige una raza.', subraza: 'Subraza', eligeSubraza: 'Elige una subraza.', ninguna: 'Ninguna',
    sumaOrigen: 'Sumar los bonos de la raza y el trasfondo', equipoInicial: 'Equipo de la clase y el trasfondo', moneda: 'po',
    detalles: [
        ['personalidad', 'Rasgos de personalidad'], ['ideales', 'Ideales'], ['vinculos', 'Vínculos'], ['defectos', 'Defectos'],
        ['apariencia', 'Apariencia'], ['historia', 'Historia'], ['notas', 'Notas'],
    ],
    monedas: [['ppt', 'Platino'], ['po', 'Oro'], ['pe', 'Electro'], ['pp', 'Plata'], ['pc', 'Cobre']],
};

export const APARTADOS = {
    dnd: DND,
    dragonball: {
        nombre: 'Dragon Ball', inicio: '/dragon-ball', crear: '/dragon-ball/nuevo', nuevo: 'Nuevo guerrero', tuyos: 'Tus guerreros',
        raza: 'Origen', eligeRaza: 'Elige un origen.', subraza: 'Tipo', eligeSubraza: 'Elige un tipo.', ninguna: 'Ninguno',
        sumaOrigen: 'Sumar los bonos del origen y el trasfondo', equipoInicial: 'Equipo de la clase, el origen y el trasfondo', moneda: 'zeni',
        detalles: [['almas', 'Almas Z (tres frases que te definen)'], ['faccion', 'Facción'], ...DND.detalles],
        // El manual solo tiene una moneda, que vale lo que una de oro
        monedas: [['po', 'Zeni']],
    },
};

export const terminosDe = (apartado) => APARTADOS[apartado] ?? DND;
