// Puntos de Batalla, artes (capítulo 1) y transformaciones (capítulo 3)

const APTITUD = 'Inteligencia, Sabiduría o Carisma';
const REPETIR = 'Una vez por transformación, o de nuevo gastando';

export const PODER = {
    // Desde cuántos Puntos de Batalla se tiene cada rasgo. conjuros y vuelo los aplica la aplicación
    umbrales: [
        { pb: 3, name: 'Poder de combate', original: 'Fighting Power', conjuros: ['Golpe de fuerza fulgurante', 'Ráfaga espiritual'], description: `Tu poder brilla como un aura que da luz tenue a 5 pies. Mientras la emites, saltas el doble y puedes empujar, arrastrar o levantar el doble. Conoces golpe de fuerza fulgurante y ráfaga espiritual, con ${APTITUD}. Puedes ocultar el aura sin usar una acción, pero entonces no tienes los beneficios de tus Puntos de Batalla ni puedes transformarte.` },
        { pb: 3, name: 'Detectar poder de combate', original: 'Detect Battle Power', description: 'Cierras los ojos y, con una prueba de Sabiduría (Percepción), notas los Puntos de Batalla de las criaturas a 120 pies, a qué distancia están y si son más fuertes que tú. No notas a quien oculta su poder.' },
        { pb: 10, name: 'Arte de danzar en el cielo', original: 'Dancing Sky Art', description: 'Vuelas 10 pies. Son 20 pies con 25 Puntos de Batalla, hasta 2 horas fuera del combate, y 30 pies con 50, hasta 4 horas. Si ya volabas, se suma.' },
        { pb: 25, name: 'Entrenamiento de simulación mental', original: 'Mental Simulation Training', description: 'Meditando 4 horas durante un descanso entrenas en el plano de los sueños, tú solo contra la imagen de un amigo o enemigo del pasado, o con otra criatura.' },
        { pb: 50, name: 'Alma de dragón', original: 'Dragon Soul', description: '+2 a Fuerza, Destreza o Constitución. El máximo de esa característica también sube 2.', modificadores: [{ tipo: 'elige', clave: 'dragon', titulo: 'Alma de dragón', que: 'caracteristica', cantidad: 1, valor: 2, opciones: ['STR', 'DEX', 'CON'], sube_maximo: true }] },
    ],
    artes: [
        { name: 'Energía', original: 'Energy', coste: 3, impulso: 'Al impactar: suma el dado al daño', description: 'Tu potencial y tu vigor. Da Puntos de Batalla extra iguales a la mitad de su dado. Pruebas: cambiar el aspecto de tu aura, calcular el rango de Energía de otro o notar que un enemigo se contiene. Impulso: una vez por turno, justo después de impactar, gastas 3 PB y sumas el dado al daño.' },
        { name: 'Foco', original: 'Focus', coste: 1, impulso: 'Al atacar: suma el dado a la tirada', description: 'Tu serenidad y tu dominio de las artes marciales. Detectar poder de combate alcanza 10 pies más por cada cara de su dado. Pruebas: reconocer un estilo de lucha, entender una técnica o aprenderla deprisa. Impulso: una vez por turno, al atacar, gastas 1 PB y sumas el dado a la tirada, antes o después de tirar.' },
        { name: 'Alma', original: 'Soul', coste: 5, impulso: 'Al salvar: suma el dado a la salvación', description: 'La naturaleza de tu ki. Aprendes tantos conjuros de nivel 1 o más como la mitad de su dado, de cualquier clase, y lanzas cada uno sin gastar espacio una vez por descanso largo. Aprenderlo lleva el doble de semanas que su nivel, con un maestro. Pruebas: manejar tu ki con precisión o leer el alma y las emociones de otro. Impulso: una vez por turno, en una salvación, gastas 5 PB y sumas el dado.' },
    ],
    // El rango sube solo con el nivel: 1, 5, 9, 13 y 17
    rangos: [['C', 4], ['B', 6], ['A', 8], ['S', 10], ['Z', 12]],
    reglas: [
        'Con una acción invocas una transformación y pagas sus Puntos de Batalla, que vuelven con un descanso largo. La dejas cuando quieras, sin acción.',
        'Las características potenciadas suman +1 a sus pruebas por cada clase activa.',
        'La CD de sus efectos es 8 + competencia + la mitad del dado de su arte.',
        'Al acabar haces una prueba de estrés: d20 + el dado de su arte contra la CD de la forma. Si fallas, sufres un nivel de agotamiento por cada clase activa.',
        'Dominar una clase cuesta tiempo y dinero: Class-Up 60 días y 500 zeni, Super Class-Up 125 días y 5.000 zeni, Ultimate Class-Up 250 días y 50.000 zeni. Al dominarla eliges una propiedad: potenciar otra característica, durar el doble (hasta 24 horas), controlar el poder salvaje o seguir transformado a 0 puntos de golpe.',
    ],
};

const clase = (nivel, pb, cd, multiplicador, propiedades, mas) => ({ nivel, pb, cd, multiplicador, propiedades, ...mas });
const SAIYAN = ['Saiyan', 'Ascendencia saiyan'];

/**
 * para: orígenes o suborígenes que pueden aprenderla (sin él, todos). automatica: nivel desde el que se conoce por el origen.
 * pb: coste de cada clase, que se suma al de las anteriores; [1, 4] deja elegir cuántos se gastan y el multiplicador va por punto.
 */
export const TRANSFORMACIONES = [
    {
        name: 'Barrera de luz', original: 'Barrier of Light', para: ['Kaioshin'], arte: 'Alma', duracion: 'Hasta 1 minuto', potencia: ['CON', 'WIS', 'CHA'],
        description: 'Desatas tu chispa divina y un halo de luz aparece a tu espalda.',
        clases: [clase(2, 12, 18, 100, [
            ['Halo de la providencia', '+1 a la CA.'],
            ['Ira divina: absolución (4 PB)', 'Acción: relámpago de 60 pies de largo y 5 de ancho. Salvación de Destreza, 4d6 de relámpago o la mitad.'],
            ['Ira divina: purificación (6 PB)', 'Acción: explosión de 20 pies de radio a 120 pies. Salvación de Constitución, 8d8 radiante y derribado, o la mitad.'],
            ['Ira divina: juicio (1 a 6 PB)', 'Acción: contra una criatura a 120 pies. Salvación de Destreza o 1d6 radiante por punto y velocidad a la mitad hasta el inicio de tu siguiente turno.'],
        ], { modificadores: [{ tipo: 'ca', valor: 1 }] })],
    },
    {
        name: 'Voluntad demoníaca', original: 'Demonic Will', para: ['Makaioshin'], arte: 'Alma', duracion: 'Hasta 1 minuto', potencia: ['CON', 'INT', 'CHA'],
        description: 'Absorbes la energía de los reinos oscuros. Tu aspecto cambia (1d4): 1, el pelo te crece como humo; 2, cuernos; 3, la ropa se funde con tu piel como tatuajes; 4, marcas de sangre en la cara.',
        clases: [clase(1, 8, 12, 50, [
            ['Aura profana', 'La adivinación y los sensores mágicos solo te afectan si quieres. Al transformarte, las criaturas a 30 pies superan una salvación de Sabiduría o quedan hechizadas hasta el final de tu siguiente turno.'],
            ['Hechicería demoníaca', 'Lanzas corona de locura, oscuridad y arma espiritual, una vez cada uno por transformación sin gastar espacio. Para repetirlos usas un espacio o el doble de su nivel en PB.'],
        ])],
    },
    {
        name: 'Gran simio', original: 'Great Ape', para: ['Saiyan'], automatica: 1, arte: 'Energía', duracion: 'Hasta 8 horas', potencia: ['STR', 'CON'], descanso: true, temporales: 'maximos',
        description: 'Con la luna llena, el saiyan se vuelve un simio gigante. Necesitas tu cola: si te la cortan, se acaba. Si empiezas tu turno viendo la luna llena, te transformas aunque no quieras. Una vez por descanso largo.',
        clases: [clase(1, 0, 18, 10, [
            ['Poder salvaje', 'En tu turno vas hacia la criatura más cercana y la atacas; si hay varias, se decide al azar. No puedes lanzar conjuros ni concentrarte.'],
            ['Gran simio saiyan', 'Eres Enorme y ganas tantos puntos de golpe temporales como tu máximo. Al perderlos, tu cola queda expuesta: CA 10 + Destreza, 25 puntos de golpe y vulnerable al daño cortante.'],
            ['Rayo del gran simio (1 a 4 PB)', 'Acción: llamas de 60 pies de largo y 5 de ancho. Salvación de Destreza, 2d10 de fuego por punto o la mitad.'],
        ])],
    },
    {
        name: 'Kaio-ken', original: 'Kaio-Ken', arte: 'Energía', duracion: 'Hasta 1 asalto', potencia: ['STR', 'DEX', 'WIS'], acumulable: true,
        description: 'Una bruma carmesí te envuelve y multiplica tu poder un instante.',
        clases: [clase(1, [1, 4], 24, 2, [
            ['Superar los límites', 'Ventaja en Percepción por oído o vista. Tira el dado de Energía y multiplícalo por 5: es la velocidad que ganas hasta el final de tu siguiente turno.'],
            ['Puño del rey', 'Hasta el final de tu siguiente turno, la primera criatura a la que impactes recibe un dado de Energía de daño por punto gastado, más tu Constitución.'],
        ])],
    },
    {
        name: 'Poder máximo', original: 'Maximum Power', arte: 'Energía', duracion: 'Hasta 6 asaltos', potencia: ['STR', 'CON'], acumulable: true,
        description: 'Quemas poder y aguante a toda velocidad a cambio de más fuerza.',
        clases: [clase(1, 8, 12, 10, [
            ['Estrés de poder', 'Tu velocidad pasa a 5 pies, y no puedes dejar a nadie inconsciente en vez de matarlo.'],
            ['Poder inexperto', `Cuentas como un tamaño más para cargar. Haces un ataque a máximo poder: tiras dos veces y usas la menor. Si impacta, todos sus dados de daño sacan el máximo. ${REPETIR} 4 PB.`],
        ])],
    },
    {
        name: 'Poder perfeccionado', original: 'Perfected Power', arte: 'Foco', duracion: 'Hasta 1 minuto', potencia: ['CON', 'WIS', 'CHA'], acumulable: true,
        description: 'Dominas el flujo de lo arcano en tu cuerpo. Antes tienes que saber lanzar conjuros o técnicas.',
        clases: [clase(2, 12, 18, 80, [
            ['Potencial perfecto', 'Contienes tu aura dentro de ti: siempre falla quien intente detectar o leer tus Puntos de Batalla.'],
            ['Dominio mental (1 a 6 PB)', 'Reacción al salvar con Inteligencia, Sabiduría o Carisma: +1 por punto gastado.'],
            ['Rebote espiritual', `Acción: tira el dado de Foco y recuperas un espacio de conjuro de la mitad de ese nivel o menos. ${REPETIR} 6 PB.`],
        ])],
    },
    {
        name: 'Purificación', original: 'Purification', para: ['Majin', 'Ascendencia majin'], arte: 'Alma', duracion: 'Hasta 1 minuto', potencia: ['STR', 'CON', 'CHA'],
        description: 'Liberas el poder demoníaco de tu progenitor, con un ansia nueva (1d4): 1, dulces; 2, magia; 3, destrucción; 4, engaño.',
        clases: [clase(2, 12, 18, 100, [
            ['Pesadilla renacida', 'Tomas el aspecto de tu progenitor. Al transformarte, quienes te vean a 10 pies superan una salvación de Carisma o te temen hasta el final de tu siguiente turno.'],
            ['Purificado', 'Resistencia al daño contundente, perforante y cortante. En Reforma tiras el dado de Alma en vez del d4.'],
            ['Letargo demoníaco', `Acción adicional: duermes hasta despertar en tu turno, recibir daño o que te zarandeen. Al inicio de cada turno dormido pierdes un nivel de agotamiento y recuperas un dado de Alma. ${REPETIR} 6 PB.`],
        ], { modificadores: ['Contundente', 'Perforante', 'Cortante'].map((objetivo) => ({ tipo: 'resistencia', objetivo })) })],
    },
    {
        name: 'Supernamekiano', original: 'Super Namekian', para: ['Namekiano'], arte: 'Foco', duracion: 'Hasta 1 hora', potencia: ['CON', 'WIS', 'CHA'],
        description: 'Alcanzas una consciencia superior y rompes tus límites.',
        clases: [
            clase(1, 8, 12, 50, [
                ['Regeneración concentrada', 'Con tu Regeneración rápida recuperas además un dado de Foco.'],
                ['Sabio telepático', 'Transmites ideas, emociones e imágenes a 60 pies a quien entienda algún idioma.'],
                ['Onda demoníaca (Clan del Demonio)', 'Cambias un ataque por una línea de 30 pies. Salvación de Destreza, dos dados de Foco de fuerza o la mitad.'],
                ['Sanador divino (Clan del Dragón)', 'Acción adicional: estabilizas a una criatura con 0 puntos de golpe.'],
                ['Fuerza dracónica (Clan Guerrero)', 'Con Gran namekiano ganas 10 puntos de golpe temporales, eres Enorme y tus golpes hacen un dado de Foco más.'],
            ]),
            clase(2, 12, 18, 100, [
                ['Asedio demoníaco (Clan del Demonio)', `Cambias un ataque por un cono de 15 pies. Salvación de Constitución o incapacitado hasta el inicio de tu siguiente turno. ${REPETIR} 6 PB.`],
                ['Resurgir divino (Clan del Dragón)', `Acción: revives con 1 punto de golpe a quien haya muerto en el último minuto, si no fue de viejo ni le falta nada vital. ${REPETIR} 6 PB.`],
                ['Gigante dracónico (Clan Guerrero)', 'Con Gran namekiano ganas 30 puntos de golpe temporales, eres Gargantuesco y tus golpes hacen dos dados de Foco más.'],
            ]),
        ],
    },
    {
        name: 'Super Saiyan', original: 'Super Saiyan', para: SAIYAN, arte: 'Energía', duracion: 'Hasta 1 minuto', potencia: ['STR', 'DEX', 'CHA'],
        description: 'El poder de leyenda que nace de la rabia de una raza guerrera. Mientras dura, cuentas como malvado para lo que detecte tu alineamiento, como la Nube Kinton. Qué lo despertó (1d4): 1, honrar la naturaleza saiyan; 2, no pudiste salvar a quien querías; 3, viste un futuro oscuro; 4, una humillación en combate.',
        clases: [
            clase(1, 8, 12, 50, [
                ['Confianza pura', 'No pueden hechizarte ni asustarte.'],
                ['Golpes salvajes', 'Tus golpes sin armas son mágicos. Al impactar tiras un dado de daño más y usas el mayor; si salen iguales, los sumas. Son dos dados más en Super Class-Up y tres en Ultimate Class-Up.'],
            ]),
            clase(2, 12, 18, 100, [
                ['Transformación imponente', 'Tus compañeros a 30 pies no pueden ser hechizados ni asustados.'],
                ['Aura eléctrica', 'Cuando hay un golpe sin armas, una criatura adyacente que veas recibe dos dados de Energía de relámpago.'],
            ]),
            clase(3, 20, 24, 400, [['Transformación que rompe los límites', 'Mientras asciendes, concentrado, tus gritos sacuden el mundo entero. El DM decide qué provocan.']]),
        ],
    },
    {
        name: 'Poder suprimido', original: 'Suppressed Power', para: ['Clan de Freezer'], automatica: 3, arte: 'Energía', duracion: 'Hasta 1 hora', potencia: ['DEX', 'CON', 'CHA'], descanso: true, temporales: 'arte',
        description: 'Te despojas de los exoesqueletos que contienen tu poder. Tu aspecto (1d4): 1, híbrido grotesco; 2, enorme y musculoso; 3, altísimo y con corona de espinas; 4, encorvado y de cráneo alargado. Una vez por descanso largo.',
        clases: [clase(1, 0, 12, 30, [
            ['Poder heredado', 'Al transformarte ganas un dado de Energía + Carisma en puntos de golpe temporales, que se pierden al acabar. Las criaturas que veas a 30 pies superan una salvación de Carisma o quedan hechizadas o asustadas, a tu elección, hasta el final de tu siguiente turno.'],
            ['Cambio biológico', `Al transformarte lanzas alterar el propio aspecto sin gastar espacio. ${REPETIR} 4 PB.`],
        ])],
    },
    {
        name: 'Evolución definitiva', original: 'Ultimate Evolution', para: ['Clan de Freezer'], arte: 'Energía', duracion: 'Hasta 1 minuto', potencia: ['DEX', 'CON', 'CHA'],
        description: 'Tu armadura biológica cambia de color y te rodea un aura como una llama. La creó un emperador interestelar.',
        clases: [clase(2, 12, 18, 100, [
            ['Luz todopoderosa', 'Das luz brillante a 40 pies y tenue otros 40, y disipas la oscuridad mágica de nivel 5 o menos. Al transformarte, quienes no estén cegados a 30 pies superan una salvación de Constitución o quedan cegados hasta el final de tu siguiente turno.'],
            ['Esplendor soberano', 'Sin armadura, sumas a la CA la mitad de tu Carisma (mínimo 1). Cuando lanzas tu truco de Legado hechicero, quienes elijas a 10 pies reciben un dado de Energía radiante.'],
            ['Filo del emperador', 'Tu coletazo es mágico y hace 2d6 radiante más.'],
        ], { modificadores: [{ tipo: 'ca', objetivo: 'sin_coraza', mitad_de: 'CHA' }] })],
    },
];
