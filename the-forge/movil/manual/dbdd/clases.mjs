// Títulos de las clases y subclases del capítulo 3

const recurso = (objetivo, recupera, escala, mas) => ({ tipo: 'recurso', objetivo, recupera, ...(typeof escala === 'object' ? { escala } : { valor: escala }), ...mas });
const conjuro = (objetivo, mas) => ({ tipo: 'conjuro', objetivo, ...mas });
const mitadDelNivel = (desde) => Object.fromEntries(Array.from({ length: 21 - desde }, (_, i) => [i + desde, Math.max(1, Math.floor((i + desde) / 2))]));

/**
 * Nombre en las reglas básicas => nombre en el mundo de Dragon Ball. El manual no cambia el del explorador, el brujo ni
 * el mago. Tampoco trae las reglas del artífice («Ingeniero»), que no está en las reglas básicas.
 */
export const TITULOS = {
    Bárbaro: ['Berserker', 'Berserker'], Bardo: ['Héroe', 'Hero'], Clérigo: ['Guardián', 'Guardian'], Druida: ['Cambiaformas', 'Shapeshifter'],
    Guerrero: ['Guerrero', 'Warrior'], Monje: ['Artista marcial', 'Martial Artist'], Paladín: ['Agente', 'Agent'], Pícaro: ['Élite', 'Elite'], Hechicero: ['Mutante', 'Mutant'],
};

// Cómo se las encuentra en el mundo de Dragon Ball
export const EN_EL_MUNDO = {
    Bárbaro: 'Broly y los guerreros de la tribu Karinga son buenos ejemplos.', Bardo: 'El capitán Ginyu y Tapion luchan así, cada uno con su arte.',
    Clérigo: 'Son los sabios de templos y santuarios, y algunos entrenan con una divinidad.', Druida: 'Poco comunes. Moro tiene poderes de este tipo.',
    Explorador: 'Vigilan pueblos, lugares sagrados y parques naturales, como A-17.', Guerrero: 'Bardock, soldado del ejército galáctico, era uno de los mejores.',
    Monje: 'Los más comunes desde que se publicó Ciencia Revolucionaria, que cambió las artes marciales y el control del ki.', Paladín: 'Protegen el planeta por entrenamiento o por un don divino, como Trunks.',
    Pícaro: 'Recorren los caminos perdidos o cumplen misiones en secreto. Yamcha fue uno antes que artista marcial.', Hechicero: 'Han heredado su poder o tienen facultades raras entre los suyos.',
    Brujo: 'Sirven a seres muy poderosos, a menudo divinos: muchos Kaioshin han dado su poder a mortales.', Mago: 'Suelen ser antiguos o ligados a una magia familiar, como Babidi.',
};

// Las maniobras son las del maestro de batalla del Manual del Jugador, al que remite el Bandido salvaje
const MANIOBRAS = [
    ['Arrollar', 'Al mover a alguien con el ataque sumas el dado al daño y, si es Grande o menor, supera una salvación de Fuerza o lo empujas 15 pies.'],
    ['Ataque amenazador', 'Sumas el dado al daño y supera una salvación de Sabiduría o te teme hasta el final de tu siguiente turno.'],
    ['Ataque de barrido', 'Tras impactar, otra criatura a tu alcance recibe el dado de daño si la tirada también le impactaba.'],
    ['Ataque de distracción', 'Sumas el dado al daño, y el siguiente ataque de un aliado contra ese objetivo tiene ventaja.'],
    ['Ataque de provocación', 'Sumas el dado al daño y supera una salvación de Sabiduría o tiene desventaja al atacar a otros.'],
    ['Ataque en estocada', 'Tu ataque alcanza 5 pies más, y sumas el dado al daño.'],
    ['Ataque preciso', 'Sumas el dado a la tirada de ataque, antes o después de tirar.'],
    ['Contraataque', 'Reacción cuando te fallan cuerpo a cuerpo: atacas y sumas el dado al daño.'],
    ['Derribar', 'Sumas el dado al daño y supera una salvación de Fuerza o cae derribado, si es Grande o menor.'],
    ['Desarmar', 'Sumas el dado al daño y supera una salvación de Fuerza o suelta lo que elijas.'],
    ['Finta', 'Con una acción adicional tienes ventaja contra una criatura a 5 pies, y sumas el dado al daño.'],
    ['Juego de pies evasivo', 'Al moverte sumas el dado a tu CA hasta que te detienes.'],
    ['Maniobra de reposición', 'Sumas el dado al daño, y un aliado mueve la mitad de su velocidad sin ataque de oportunidad de ese objetivo.'],
    ['Orden de ataque', 'Cambias uno de tus ataques para que un aliado use su reacción y ataque, sumando el dado al daño.'],
    ['Parada', 'Reacción cuando te hieren cuerpo a cuerpo: reduces el daño en el dado + Destreza.'],
    ['Reagrupar', 'Con una acción adicional das a un aliado el dado + tu Carisma en puntos de golpe temporales.'],
].map(([nombre, descripcion]) => ({ nombre, descripcion, modificadores: [] }));
const maniobras = (nivel) => ({ tipo: 'elige', clave: `maniobras${nivel}`, titulo: `Maniobras (nivel ${nivel})`, que: 'opcion', cantidad: 2, nivel, opciones: MANIOBRAS });

const POSES = [
    ['Pose agresiva', 'Quienes elijas a 60 pies suman 1d4 al daño cuerpo a cuerpo con armas hasta el final de tu siguiente turno.'],
    ['Pose de mando', 'Hasta seis criaturas que veas a 60 pies usan su reacción para mover la mitad de su velocidad por donde digas.'],
    ['Pose de valor', 'Hasta seis criaturas que veas a 60 pies dejan de estar asustadas.'],
    ['Pose veloz', 'Hasta seis criaturas a 60 pies tiran su inspiración: ganan 10 pies de velocidad con 1 a 4, 15 con 5 a 8 y 20 con 9 a 12, solo ese turno.'],
    ['Pose de cuerpo entero', 'Quienes elijas a 60 pies ganan puntos de golpe temporales iguales al dado + tu Carisma hasta el final de tu siguiente turno.'],
    ['Pose mística', 'Una criatura recupera un espacio de conjuro de nivel igual a la mitad del dado.'],
].map(([nombre, descripcion]) => ({ nombre, descripcion, modificadores: [] }));
const poses = (nivel, cantidad) => ({ tipo: 'elige', clave: `poses${nivel}`, titulo: `Poses de combate (nivel ${nivel})`, que: 'opcion', cantidad, nivel, opciones: POSES });

const tecnicas = (nivel, cantidad, hasta) => ({
    tipo: 'elige', clave: `tecnicas${nivel}`, titulo: `Técnicas (nivel ${nivel})`, que: 'conjuro', cantidad, nivel, caracteristica: 'WIS', de: { clase: 'Mutante', desde: 1, nivel: hasta },
});

// Clase (con su nombre de las reglas básicas) => subclases del manual. estilos: los estilos de combate del guerrero
export const subclasesDe = (estilos) => ({
    Bardo: [{
        name: 'Colegio de la Presentación', original: 'College of Presentation',
        description: 'Dominan el arte definitivo: poses complejas y apasionadas que unen cuerpo y mente para inspirar esperanza o miedo. Creada por aficionados.',
        modificadores: [poses(3, 2), poses(6, 1), poses(14, 1), { tipo: 'recurso_extra', objetivo: 'Inspiración bárdica', escala: { 3: 1, 6: 2, 14: 3 }, nivel: 3 }, recurso('Legerdemain de presentación', 'largo', 0, { caracteristica: 'CHA', nivel: 14 })],
        rasgos: [
            [3, 'Ballet arcano', 'Una vez por ronda, en tu turno, gastas una inspiración bárdica para lanzar un conjuro solo con componentes somáticos, haciendo una pose. El conjuro hace dos tiradas más de tu dado de inspiración de daño, o bien restas una tirada a la salvación de la criatura. No vale para conjuros con materiales con precio.'],
            [3, 'Inspiración del danzarín', 'Tienes un uso más de inspiración bárdica, otro en el nivel 6 y otro en el 14.'],
            [3, 'Pose de combate especial', 'Conoces dos poses, una más en el nivel 6 y otra en el 14. Con una acción adicional gastas una inspiración bárdica y haces una. Tenéis que poder veros tú y los objetivos.'],
            [6, 'Coreografía perfeccionada', 'Reacción cuando te impacta alguien que ves: recibes la mitad de daño. Y atacas dos veces con la acción de atacar si te has movido al menos 20 pies en ese turno.'],
            [14, 'Legerdemain de presentación', 'Una vez por turno, si fallas un ataque con arma, haces otro en la misma acción. Tantas veces como tu Carisma (mínimo una) por descanso largo.'],
        ],
    }],
    Clérigo: [{
        name: 'Dominio del Sacerdote Poko', original: 'Poko Priest Domain',
        description: 'Defienden su tierra con el poder de sus dioses dragón e invocan a un vasallo oscuro con forma de reptil alado.', modificadores: [],
        rasgos: [
            [2, 'Canalizar divinidad: furia del dios dragón', 'Con una acción invocas a tu vasallo oscuro a 30 pies durante 1 hora. Actúa justo después de ti: solo esquiva, salvo que gastes una acción adicional para darle otra orden. Vasallo: dragón Mediano, CA 13, PG 5 + 5 por nivel de guardián, velocidad 30 y vuelo 30 pies, FUE 14, DES 10, CON 14, INT 10, SAB 12, CAR 14, visión en la oscuridad 60 pies y resistencia al daño físico no mágico. Garra mística: tu ataque de conjuro, 5 pies, 1d8 + 2 + competencia cortante. Aliento místico: línea de 15 pies, salvación de Destreza o 1d6 + competencia radiante o necrótico.'],
            [6, 'Sonoridad de Kami', 'Tu vasallo ataca dos veces cuando se lo ordenas con tu acción adicional. Los conjuros que lances con alcance distinto de «personal» pueden salir de ti o de él.'],
            [8, 'Maldición de Kami', 'Una vez por turno, al impactar con un arma, haces 1d8 más de daño radiante o necrótico. En el nivel 14 son 2d8.'],
            [17, 'Sacrificio del dios dragón', 'Si caes a 0 puntos de golpe con tu vasallo a 120 pies o menos, puede caer él a 0 y recuperas los que le quedaban. Una vez por descanso largo.'],
        ],
        conjuros: ['Crear ropa', 'Encontrar familiar', 'Corona de locura', 'Aliento de dragón', 'Volar', 'Espíritus guardianes', 'Hechizar monstruo', 'Fabricar', 'Creación', 'Vínculo telepático'],
    }],
    Guerrero: [{
        name: 'Arquetipo de artista marcial', original: 'Martial Artist',
        description: 'Entrenan sin descanso para superar los límites del cuerpo, hasta niveles que algunos llaman sobrenaturales.',
        modificadores: [
            { tipo: 'elige', clave: 'competencia', titulo: 'Competencia adicional', que: 'opcion', cantidad: 1, nivel: 3, opciones: [
                ...[['Acrobacias', 'acrobacias'], ['Atletismo', 'atletismo'], ['Historia', 'historia'], ['Perspicacia', 'perspicacia']].map(([nombre, id]) => ({ nombre, descripcion: '', modificadores: [{ tipo: 'habilidad', objetivo: id }] })),
                { nombre: 'Un idioma', descripcion: 'Apunta cuál en las notas.', modificadores: [] },
            ] },
            recurso('Ki del guerrero', 'corto', mitadDelNivel(3), { nivel: 3 }), recurso('Rugido ferviente', 'largo', 2, { nivel: 7 }),
            { ...estilos, clave: 'estilo', titulo: 'Estilo de combate adicional', nivel: 10 },
        ],
        rasgos: [
            [3, 'Competencias adicionales (artista marcial)', 'Competencia en Acrobacias, Atletismo, Historia o Perspicacia, o un idioma más.'],
            [3, 'Poder monástico', 'Tienes puntos de ki iguales a la mitad de tu nivel de guerrero. Los recuperas con un descanso corto o largo, meditando 30 minutos. Si gastas 1 o más como parte de tu acción, atacas una vez con un arma como acción adicional. Ataque de ki: competencia + Sabiduría. Golpe potenciado: 1 ki para tener ventaja en un ataque. Sentido salvaje: reacción y 1 ki cuando te ataca a distancia alguien a 30 pies; te teletransportas detrás de él y el ataque falla. Fortaleza de ki: acción adicional y 1 ki; este turno mueves el triple de peso y saltas 10 pies más.'],
            [7, 'Rugido ferviente', 'Al hacer una salvación ruges con todo tu espíritu y tienes ventaja. Se oye a 100 pies. Dos veces por descanso largo.'],
            [10, 'Estilo de combate adicional', 'Eliges un segundo estilo de combate.'],
            [15, 'Maestro de artes marciales', 'Flecha de ki: con una acción y 2 ki, ataque a distancia a 120 pies que hace 2d10 + la mitad de tu nivel de guerrero de fuerza. Espíritu ascendente: con una acción adicional y 4 ki usas Tomar aliento aunque no te queden usos.'],
            [18, 'Guerrero de leyenda', 'Si tiras iniciativa sin ki, recuperas 2 puntos.'],
        ],
    }],
    Monje: [{
        name: 'Camino del Espiritualista', original: 'Way of the Spiritualist',
        description: 'Místicos que convierten su ki en técnicas, como si fueran conjuros. A menudo estudian con los grandes maestros y acaban fundando su propio dojo.',
        modificadores: [
            { tipo: 'elige', clave: 'trucos', titulo: 'Trucos de espiritualista', que: 'conjuro', cantidad: 2, nivel: 3, caracteristica: 'WIS', de: { clase: 'Mutante', nivel: 0 } },
            tecnicas(3, 2, 1), tecnicas(6, 1, 2), tecnicas(11, 2, 3), tecnicas(17, 1, 4), recurso('Espíritu arrollador', 'largo', 1, { nivel: 3 }),
        ],
        rasgos: [
            [3, 'Artes espiritualistas', 'Aprendes dos trucos y dos conjuros de la lista de mutante: tus técnicas. Lanzas cada una gastando tanto ki como su nivel, sin materiales y con Sabiduría. Tienes una más en el nivel 6 (hasta nivel 2), dos más en el 11 (hasta nivel 3) y otra en el 17 (hasta nivel 4). En cada nivel puedes cambiar una. Desde el nivel 5 gastas ki de más para subir su nivel, hasta 3 de ki por conjuro (4 en el nivel 9, 5 en el 13 y 6 en el 17).'],
            [3, 'Expresión del espiritualista', 'Con una acción haces una muestra de ki a 10 pies: detectar ki en un ser vivo, levitar piedras 1 minuto, un efecto sensorial inofensivo o un aura a tu alrededor. Hasta cinco a la vez, con concentración.'],
            [3, 'Espíritu arrollador', 'Con una acción recuperas tanto ki como saques en tu dado de artes marciales. Una vez por descanso largo.'],
            [6, 'Poder del espiritualista', 'Si lanzas un truco con tu acción, das un golpe sin armas como acción adicional. En tu ráfaga de golpes puedes cambiar uno por un truco.'],
            [11, 'Lanzamiento potente', 'Sumas tu Sabiduría al daño de los trucos de mutante de tus artes espiritualistas.'],
            [17, 'Ascensión del espiritualista', 'Tras lanzar un conjuro mueves tu velocidad y das dos golpes sin armas. Tus conjuros hacen un dado de artes marciales más de daño. Y con Espíritu arrollador sumas tu Sabiduría.'],
        ],
    }],
    Paladín: [
        {
            name: 'Juramento del Reparto de Leche', original: 'Oath of Milk Delivery',
            description: 'Una orden nacida del durísimo entrenamiento del Duende Tortuga. Sus votos: mejorar siempre, ser puntual, responder de tus actos y no dejar que nada te detenga. Creada por aficionados.',
            modificadores: [
                { tipo: 'ca_base', objetivo: 'CON', objetivo2: 'CHA', valor: 10, sin_destreza: true, nivel: 15 }, { tipo: 'ca', objetivo: 'con_armadura_pesada', valor: 1, nivel: 15 }, recurso('Lechero mítico', 'largo', 1, { nivel: 20 }),
            ],
            rasgos: [
                [3, 'Canalizar divinidad: calcio extra', 'Con una acción ganas puntos de golpe temporales iguales a tu nivel + Carisma.'],
                [3, 'Canalizar divinidad: propósito firme', 'Con una acción eliges tantas criaturas a 30 pies como tu Carisma (mínimo una). Durante 1 minuto, ellas y tú podéis repetir una vez un ataque, una prueba o una salvación.'],
                [7, 'Aura láctea', 'Tú y quienes elijas a 10 pies sois inmunes al envenenamiento y tenéis ventaja en las salvaciones contra el agotamiento. En el nivel 18, a 30 pies.'],
                [15, 'Bebida relajante', 'Las pociones de curación que das curan el máximo. Además, sin armadura tu CA es 10 + Constitución + Carisma, y con armadura pesada ganas +1.'],
                [20, 'Lechero mítico', 'Con una acción adicional, durante 1 minuto: una vez por turno conviertes en impacto un ataque con arma fallado; recuperas 1 + Carisma puntos de golpe al empezar tu turno si tienes al menos 1; y corres como acción adicional sin provocar ataques de oportunidad.'],
            ],
            conjuros: ['Don de celeridad', 'Marca del cazador', 'Mejorar característica', 'Restablecimiento menor', 'Siesta', 'Paso del trueno', 'Libertad de movimiento', 'Localizar criatura', 'Despertar', 'Potenciar habilidad'],
        },
        {
            name: 'Juramento del Espíritu', original: 'Oath of Spirit',
            description: 'Siguen la escuela de espada Kikoukenjutsu: dominan el arte de la guerra para conservar el de la paz. Sus votos: la espada de la esperanza, enseñar a otros, proteger la Tierra y luchar sin arrepentirse.',
            modificadores: [recurso('Tajo resplandeciente', 'largo', 1, { nivel: 3 }), recurso('Excálibur espiritual', 'largo', 1, { nivel: 20 })],
            rasgos: [
                [3, 'Canalizar divinidad: tajo resplandeciente', 'Con una acción adicional, durante 1 minuto tus armas alcanzan 10 pies más. Una vez por descanso largo, o gastando un espacio de nivel 5.'],
                [3, 'Canalizar divinidad: luz de la voluntad', 'Con una acción gritas con un poder radiante: quienes elijas a 20 pies superan una salvación de Fuerza o caen derribados.'],
                [7, 'Golpe salvaje', 'Al atacar, usas una acción adicional para teletransportarte la mitad de tu velocidad antes de cada ataque.'],
                [15, 'Corriente de tajos', 'Una vez por turno, si fallas un ataque con arma, haces otro en la misma acción.'],
                [20, 'Excálibur espiritual', 'Con una acción, un arma tuya es energía pura durante 1 minuto: brilla, es mágica, hace daño radiante que ignora la resistencia y trata la inmunidad como resistencia, desintegra a quien deje a 0 y te permite usar castigo divino sin gastar un espacio de nivel 1. Una vez por descanso largo, o gastando un espacio de nivel 5.'],
            ],
            conjuros: ['Salto', 'Golpe del céfiro', 'Postimagen', 'Arma espiritual', 'Intermitencia', 'Arma elemental', 'Disco destructor', 'Libertad de movimiento', 'Paso lejano', 'Golpe del viento de acero'],
        },
    ],
    Pícaro: [{
        name: 'Bandido salvaje', original: 'Wild Bandit', description: 'Han hecho su hogar en los páramos, un mundo sin ley donde solo mandan los bandidos.',
        modificadores: [
            { tipo: 'elige', clave: 'habilidades', titulo: 'Competencias adicionales', que: 'habilidad', cantidad: 2, nivel: 3, opciones: ['trato_animales', 'perspicacia', 'naturaleza', 'supervivencia'] },
            recurso('Dados de superioridad (d8)', 'corto', { 3: 4, 9: 5, 17: 6 }, { nivel: 3 }), maniobras(3), maniobras(9), maniobras(13), maniobras(17),
            conjuro('Marca del cazador', { nivel: 3, recupera: 'largo', caracteristica: 'WIS' }), conjuro('Puño colmillo de lobo', { nivel: 3, recupera: 'largo', caracteristica: 'WIS' }),
        ],
        rasgos: [
            [3, 'Competencias adicionales (bandido)', 'Competencia en dos de estas: Trato con Animales, Perspicacia, Naturaleza o Supervivencia. Puedes cambiar una por una herramienta.'],
            [3, 'Superioridad en combate', 'Conoces dos maniobras y dos más en los niveles 9, 13 y 17. Tienes cuatro dados de superioridad d8 (cinco en el nivel 9 y seis en el 17), que recuperas con un descanso corto o largo. Una maniobra por ataque. CD: 8 + competencia + Sabiduría.'],
            [3, 'Artes secretas', 'Lanzas marca del cazador y puño colmillo de lobo con Sabiduría, una vez cada uno por descanso largo. Gastando un dado de superioridad vuelves a lanzarlos.'],
            [9, 'Despertar lupino', 'Ventaja en Percepción por oído u olfato, y saltas 10 pies más.'],
            [13, 'Lobo solitario', 'Al tirar iniciativa, si hay más enemigos que aliados, tú y otra criatura a 10 pies sumáis el doble de tu Sabiduría.'],
            [17, 'Bandido de los páramos', 'Recuperas un dado de superioridad cuando dejas a alguien a 0 con tu ataque furtivo.'],
        ],
    }],
    Hechicero: [{
        name: 'Alma monástica', original: 'Monastic Soul', description: 'Descienden de guerreros monásticos y tienen una cantidad enorme de ki sin apenas entrenar.',
        modificadores: [
            { tipo: 'pg_nivel', valor: 1 }, { tipo: 'ca_base', objetivo: 'CHA', valor: 13, sin_destreza: true }, { tipo: 'desarmado', escala: { 1: 4, 14: 6 }, caracteristica: 'CHA' }, recurso('Desatar el ki', 'largo', 1, { nivel: 18 }),
        ],
        rasgos: [
            [1, 'Fortaleza de hechicero', 'Un punto de golpe máximo más por nivel de mutante. Sin armadura, tu CA es 13 + Carisma mientras no estés incapacitado.'],
            [1, 'Golpes de hechicería', 'Sin armadura, usas Carisma en tus golpes sin armas, que hacen 1d4 (1d6 en el nivel 14) y son mágicos. Una vez por turno, al impactar, gastas un espacio de conjuro para hacer 2d6 más de fuerza, y 1d6 más por cada nivel por encima del 1 (máximo 6d6).'],
            [6, 'Aluvión de hechicería', 'Cuando impactas con un truco o alguien falla su salvación contra uno, gastas 1 punto de hechicería para mover la mitad de tu velocidad y dar un golpe sin armas como acción adicional.'],
            [14, 'Incursión astral', 'Reacción al dar un golpe sin armas: gastas hasta 3 puntos de hechicería y haces tantos ataques a 30 pies como puntos. Ignoran la media cobertura y tratan la de tres cuartos como media.'],
            [18, 'Desatar el ki', 'Con una acción, durante 1 minuto: resistencia a todo el daño, vuelas a tu velocidad (o el doble si ya volabas) y das un golpe sin armas más con tu acción. Una vez por descanso largo, o gastando 7 puntos de hechicería.'],
        ],
    }],
    Brujo: [
        {
            name: 'Señor del Tiempo', original: 'Lord of Time', description: 'Un ser de fuera del tiempo te ha elegido: Zamas, Fu, Chronoa, Mechikabura, Demigra... Creada por aficionados.',
            modificadores: [conjuro('Orientación divina', { caracteristica: 'CHA' }), conjuro('Palabra radiante', { caracteristica: 'CHA' }), recurso('Juicio temporal (d4)', 'largo', mitadDelNivel(1)),
                recurso('Inscripción de Cronos', 'corto', 1, { nivel: 10 }), recurso('Laberinto del tiempo', 'largo', 1, { nivel: 14 })],
            rasgos: [
                [1, 'Bendición del tiempo', 'Conoces orientación divina y palabra radiante, que no cuentan para tu límite de trucos.'],
                [1, 'Juicio temporal', 'Tienes tantos d4 como la mitad de tu nivel de brujo (mínimo uno). Reacción cuando una criatura a 10 pies ataca, lanza un conjuro, o hace una salvación o una prueba: gastas uno y restas el resultado. Los recuperas con un descanso largo.'],
                [6, 'Reescribir la historia', 'Con una acción, tú y una criatura que veas a 60 pies cambiáis de sitio sin provocar ataques de oportunidad.'],
                [10, 'Inscripción de Cronos', 'Con una acción ves durante 1 minuto cómo era ese lugar en el pasado, hasta tantos años atrás como la mitad de tu nivel de brujo. Una vez por descanso corto o largo. Además notas lo que ha viajado en el tiempo.'],
                [14, 'Laberinto del tiempo', 'Al impactar, mandas a la criatura una ronda al futuro. Al volver hace una salvación de Sabiduría o recibe 8d8 psíquico; quien muera así se pierde en el tiempo y solo vuelve con un deseo. Una vez por descanso largo, o gastando un espacio de nivel 5.'],
            ],
            conjuros: ['Favor divino', 'Don de celeridad', 'Augurio', 'Bolsillo de muñeca', 'Acelerar', 'Ralentizar', 'Adivinación', 'Sanctasanctórum privado', 'Comunión', 'Desvío temporal'],
        },
        {
            name: 'Progenitor Majin', original: 'Majin Progenitor', description: 'Tu patrón es un mago de más allá de las estrellas ligado a la raza demoníaca. Te ha marcado, y la marca aviva tu poder y tus ansias.',
            modificadores: [recurso('Marca del Majin', 'largo', 1), recurso('Drenar lo arcano', 'corto', 2, { nivel: 6 }), recurso('Copia mística', 'largo', 1, { nivel: 14 })],
            rasgos: [
                [1, 'Marca del Majin', 'Con una acción manifiestas tu marca hasta que la quites o caigas inconsciente: no necesitas comer, beber, respirar ni dormir; no te pueden hechizar; usas Carisma en vez de Fuerza en pruebas y salvaciones; y tu CA es 10 + Destreza + Carisma. Una vez por descanso largo, por descanso corto desde el nivel 6 y sin límite desde el 14.'],
                [6, 'Drenar lo arcano', 'Transformado, cuando dejas a alguien a 0 usas tu reacción para crear un espacio de conjuro del nivel que quieras, hasta el más alto que tengas. Dura hasta el siguiente descanso largo. Dos veces por descanso corto o largo.'],
                [10, 'Aguante de mago', 'Al empezar tu turno con la mitad de los puntos de golpe o menos, y al menos 1, recuperas 1 + Carisma. Los huesos rotos se curan en 1 hora.'],
                [14, 'Copia mística', 'Transformado, con una acción imitas la acción de un humanoide que hayas visto a 60 pies en el último minuto, sin sus requisitos. Si es un conjuro, gastas el espacio. Usas tu CD de brujo. Una vez por descanso largo.'],
            ],
            conjuros: ['Perdición', 'Risa horrible', 'Postimagen', 'Alterar el propio aspecto', 'Revivir', 'Sable espiritual', 'Tentáculos negros', 'Asesino fantasmal', 'Ola destructiva', 'Alzar a los muertos'],
        },
    ],
});
