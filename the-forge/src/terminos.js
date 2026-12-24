// Los nombres que dependen del manual. La aplicación móvil los cambia por los suyos (movil/src/terminos.js)

export const T = {
    raza: 'Raza', eligeRaza: 'Elige una raza.', subraza: 'Subraza', eligeSubraza: 'Elige una subraza.', ninguna: 'Ninguna',
    sumaOrigen: 'Sumar los bonos de la raza y el trasfondo', equipoInicial: 'Equipo de la clase y el trasfondo', moneda: 'po',
};

// Si se puede elegir entre varios manuales
export const VARIOS_MANUALES = true;

export const DETALLES = [
    ['personalidad', 'Rasgos de personalidad'], ['ideales', 'Ideales'], ['vinculos', 'Vínculos'], ['defectos', 'Defectos'],
    ['apariencia', 'Apariencia'], ['historia', 'Historia'], ['notas', 'Notas'],
];

export const MONEDAS = [['ppt', 'Platino'], ['po', 'Oro'], ['pe', 'Electro'], ['pp', 'Plata'], ['pc', 'Cobre']];

// Pestañas de la ficha que solo tiene ese manual, como las de CharacterSheet. Las pinta components/Ficha/Extra.jsx
export const PESTANAS_DEL_MANUAL = [];
