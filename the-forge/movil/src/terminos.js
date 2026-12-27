import * as web from '../../src/terminos.js';
import { MUNDO } from './mundo.js';

// Sustituye a src/terminos.js. En D&D son los nombres de la web; en Dragon Ball, los de su manual
const DRAGON_BALL = {
    T: {
        raza: 'Origen', eligeRaza: 'Elige un origen.', subraza: 'Tipo', eligeSubraza: 'Elige un tipo.', ninguna: 'Ninguno',
        sumaOrigen: 'Sumar los bonos del origen y el trasfondo', equipoInicial: 'Equipo de la clase, el origen y el trasfondo', moneda: 'zeni',
    },
    DETALLES: [['almas', 'Almas Z (tres frases que te definen)'], ['faccion', 'Facción'], ...web.DETALLES],
    // El manual solo tiene una moneda, que vale lo que una de oro
    MONEDAS: [['po', 'Zeni']],
    PESTANAS_DEL_MANUAL: [['poder', 'Poder', 'Poder', 'M13 2 4 14h7l-1 8 9-12h-7z']],
};

export const { T, DETALLES, MONEDAS, PESTANAS_DEL_MANUAL } = MUNDO === 'dragonball' ? DRAGON_BALL : web;

// Cada apartado tiene el suyo
export const VARIOS_MANUALES = false;
