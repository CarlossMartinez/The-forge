// Orígenes (capítulo 1), trasfondos y dotes (capítulo 3). El campo «original» es el nombre en el manual, que está en inglés

const VISION = ['Visión en la oscuridad', 'Ves en luz tenue como si fuera brillante, y en la oscuridad como si fuera tenue, hasta 60 pies y sin distinguir colores.'];
const SUERTE = ['Suerte de los mortales', 'Cuando sacas un 1 en el d20 de un ataque, una prueba de característica o una salvación, vuelves a tirar y usas el nuevo resultado.'];
const MANOS = ['Manos curativas', 'Con una acción tocas a una criatura y recupera tantos puntos de golpe como tu nivel. Una vez por descanso corto o largo.'];
const REFORMA = ['Reforma', 'Cuando un arma no mágica te hace daño contundente, perforante o cortante y no te deja a 0, usas tu reacción para tirar 1d4 y reducir ese daño.'];
const DULCES = ['Dulces delicias', 'Lanzas buenas bayas sin gastar espacio una vez por descanso largo, en forma de caramelos, galletas o rosquillas. También puedes lanzarlo con tus espacios.'];
const COMPLEXION = ['Complexión poderosa', 'Cuentas como una criatura de un tamaño más para lo que puedes cargar, empujar, arrastrar o levantar.'];
const TEMPLE = ['Temple de guerrero', 'Ventaja en las salvaciones para no ser asustado o dejar de estarlo.'];
const ESPIRITU = ['Espíritu saiyan', 'Si te falta la mitad o más de los puntos de golpe y no has recibido daño en 10 minutos, recuperas tantos como tu nivel. Una vez por descanso largo.'];
const MANIACO = ['Maníaco del combate', 'Tus golpes sin armas hacen 1d6 contundente. Desde el nivel 3 cuentan como armas de adamantina.'];
const CARDINAL = ['Clarividencia cardinal', 'Eliges un punto cardinal como signo de tu nacimiento: siempre sabes hacia dónde queda.'];
const CREACION = ['Discípulo de la creación', 'Conoces el truco taumaturgia. Con él también creas una baratija o herramienta no mágica que quepa en la mano y que dura hasta el final de tu siguiente turno.'];

const vision = { tipo: 'sentido', objetivo: 'Visión en la oscuridad 60 pies' };
const conjuro = (objetivo, mas) => ({ tipo: 'conjuro', objetivo, ...mas });
const veces = (objetivo, recupera = 'largo') => ({ tipo: 'recurso', objetivo, recupera, valor: 1 });
// Tantas veces como el bonificador por competencia
const porCompetencia = (objetivo) => ({ tipo: 'recurso', objetivo, recupera: 'largo', escala: { 1: 2, 5: 3, 9: 4, 13: 5, 17: 6 } });
const idioma = (objetivo) => ({ tipo: 'idioma', objetivo });

const ARTES = ['Energía', 'Foco', 'Alma'];
// El manual manda usar las reglas de Tasha: los puntos de característica se ponen donde se quiera
const comunes = (velocidad, arte, idiomas) => [
    { tipo: 'elige', clave: 'dos', titulo: 'Característica que sube 2', que: 'caracteristica', cantidad: 1, valor: 2 },
    { tipo: 'elige', clave: 'uno', titulo: 'Otra que sube 1', que: 'caracteristica', cantidad: 1, valor: 1, distinta: 'dos' },
    { tipo: 'velocidad_base', valor: velocidad }, idioma('Común'),
    ...(idiomas ?? [{ tipo: 'elige', clave: 'idioma', titulo: 'Idioma adicional', que: 'idioma', cantidad: 1 }]),
    arte ? { tipo: 'arte', objetivo: arte } : { tipo: 'elige', clave: 'arte', titulo: 'Arte que sube un rango', que: 'arte', cantidad: 1, opciones: ARTES },
];

const maniaco = { tipo: 'desarmado', valor: 6, caracteristica: 'STR' };
const kitTerricola = { equipo: { 'Ropas de viaje': 1, Mochila: 1, Petate: 1, 'Baraja': 1, 'Recuerdo de la infancia': 1, 'Cápsula dyno': 1 }, oro: 10 };

export const ORIGENES = [
    {
        name: 'Androide', original: 'Android',
        description: 'Creados como armas por el Dr. Gero, androides y humanos artificiales llevan mejoras cibernéticas que los separan del resto. Tipo: terrícola. Tamaño Mediano o Pequeño, a tu elección.',
        modificadores: [
            ...comunes(30, 'Energía'), vision, { tipo: 'resistencia', objetivo: 'Veneno' },
            { tipo: 'elige', clave: 'legado', titulo: 'Legado ancestral', que: 'habilidad', cantidad: 2 },
        ],
        rasgos: [
            ['Legado ancestral', 'Competencia en dos habilidades. Si este origen sustituye a otro, puedes conservar en su lugar las habilidades y las velocidades de trepar, volar o nadar que tenías.'],
            ['Sin edad', 'Envejeces un año por cada diez. No te afecta nada que envejezca y no puedes morir de viejo.'],
            VISION,
            ['Naturaleza construida', 'Eres inmune a las enfermedades y no necesitas comer, beber ni respirar. Ventaja contra ser envenenado y resistencia al veneno. No duermes ni pueden dormirte con magia: haces un descanso largo con 4 horas de inactividad, consciente.'],
            ['Alma silenciosa', 'Las pruebas de Percepción para detectar tus Puntos de Batalla tienen desventaja. Desde el nivel 3 fallan siempre.'],
        ],
        datos: { equipo: { 'Ropas de viaje': 1, 'Emblema de tu creador': 1, 'Planos de tu cuerpo': 1 }, oro: 15 },
        subrazas: [
            {
                name: 'Modelo de absorción de energía', original: 'Energy Absorption', description: 'Este modelo se alimenta de la energía de otros.',
                modificadores: [conjuro('Picadura drenante')], rasgos: [['Absorción de energía', 'Conoces el truco picadura drenante. Lo lanzas con Inteligencia, Sabiduría o Carisma.']],
            },
            {
                name: 'Modelo de energía infinita', original: 'Infinite Energy', description: 'Su fuente de energía no se agota nunca.', modificadores: [],
                rasgos: [['Energía infinita', 'No te agotas por falta de descanso, y tienes ventaja en las salvaciones para evitar el agotamiento o librarte de él.']],
            },
        ],
    },
    {
        name: 'Terrícola', original: 'Earthling',
        description: 'Los habitantes de la Tierra. Menos fuertes que un saiyan, pero lo compensan con valentía e ingenio. Tipo: terrícola. Tamaño Mediano o Pequeño, a tu elección.',
        modificadores: comunes(30), rasgos: [SUERTE], datos: kitTerricola,
        subrazas: [
            {
                name: 'Tipo humano', original: 'Human-Type', description: 'Los terrícolas más versátiles y variados, de Ciudad Satán al Confín Occidental.',
                modificadores: [
                    { tipo: 'elige', clave: 'habilidad', titulo: 'Habilidad', que: 'habilidad', cantidad: 1 },
                    { tipo: 'elige', clave: 'dote', titulo: 'Dote', que: 'dote', cantidad: 1, opciones: ['Ancestro triclope', 'Iniciado de la Academia de Transformismo', 'Peso pesado'] },
                ],
                rasgos: [['Versatilidad humana', 'Competencia en una habilidad y una dote, si cumples su requisito.']],
            },
            {
                name: 'Tipo animal', original: 'Animal-Type', description: 'La animorfalina los convirtió para siempre en humanoides con rasgos de animal.',
                modificadores: [vision, {
                    tipo: 'elige', clave: 'aspecto', titulo: 'Aspecto de animorfalina', que: 'opcion', cantidad: 1, opciones: [
                        { nombre: 'Trepador', descripcion: 'Trepas 25 pies. Si caes de muy alto, usas tu reacción para una salvación de Destreza (CD 10) y aterrizas de pie.', modificadores: [] },
                        { nombre: 'Nadador', descripcion: 'Nadas 30 pies y respiras aire y agua, pero tienes que sumergirte una vez cada 8 horas.', modificadores: [] },
                        { nombre: 'Sentidos agudos', descripcion: 'Competencia en Percepción.', modificadores: [{ tipo: 'habilidad', objetivo: 'percepcion' }] },
                    ],
                }],
                rasgos: [VISION, ['Aspecto de animorfalina', 'La droga te dejó una marca: trepas, nadas o tienes los sentidos más agudos, según lo que elijas.'], ['Habla con las bestias', 'Las bestias entienden lo que dices. Tú no las entiendes a ellas de forma especial.']],
            },
            {
                name: 'Tipo monstruo', original: 'Monster-Type', description: 'Humanoides traviesos del pueblo meshikiya, hechos a los páramos de los bosques de setas.',
                modificadores: [vision, porCompetencia('Rostro inquietante')],
                rasgos: [VISION, ['Rostro inquietante', 'Reacción cuando te ataca una criatura que ves: tiene desventaja en ese ataque. Se decide antes de saber si impacta. Tantas veces como tu competencia por descanso largo.']],
            },
        ],
    },
    {
        name: 'Clan de Freezer', original: 'Frieza Clansman',
        description: 'Raza de monarcas mutantes, con gran talento y fama de crueles. Unos abusan de su herencia y otros buscan devolver el honor a los suyos. Tipo: alienígena. Tamaño Pequeño; desde el nivel 3 puedes ser Mediano.',
        modificadores: [
            ...comunes(35, 'Energía', [idioma('Tsundorano')]), { tipo: 'resistencia', objetivo: 'Frío' }, { tipo: 'ca_base', valor: 12 }, porCompetencia('Coletazo'),
            { tipo: 'elige', clave: 'legado', titulo: 'Legado hechicero: truco', que: 'conjuro', cantidad: 1, de: { clase: 'Mutante', nivel: 0 } },
        ],
        rasgos: [
            ['Resistencia gélida', 'Resistencia al daño de frío.'],
            ['Hecho para el espacio', 'Tu cuerpo aguanta el vacío del espacio.'],
            ['Legado hechicero', 'Conoces un truco de la lista de mutante. Lo lanzas con Inteligencia, Sabiduría o Carisma.'],
            ['Armadura biológica', 'Tu exoesqueleto te da CA 12 + Destreza cuando no llevas armadura. Puedes usar escudo. Desde el nivel 3 conoces la transformación Poder suprimido.'],
            ['Coletazo', 'Reacción cuando una criatura a 5 pies te hace daño cuerpo a cuerpo: la golpeas con la cola, 1d4 + Fuerza cortante. Tantas veces como tu competencia por descanso largo.'],
        ],
        datos: { equipo: { 'Ropas de calidad': 1, Túnica: 1, Baraja: 1 }, oro: 15 }, subrazas: [],
    },
    {
        name: 'Híbrido', original: 'Hybrid',
        description: 'Hijo de un terrícola y de alguien de otra raza. Uno de cada cien terrícolas lo es. Tipo: terrícola y también alienígena o de otro mundo. Tamaño Mediano o Pequeño, a tu elección.',
        modificadores: comunes(30), rasgos: [SUERTE], datos: kitTerricola,
        subrazas: [
            {
                name: 'Ascendencia majin', original: 'Hybrid Ancestry: Majin', description: 'Tienes los rasgos de los majin, menos el pasaje místico y la confección.',
                modificadores: [conjuro('Buenas bayas', { recupera: 'largo' })], rasgos: [REFORMA, DULCES],
            },
            {
                name: 'Ascendencia saiyan', original: 'Hybrid Ancestry: Saiyan', description: 'Tienes los rasgos de los saiyan, menos la cola.',
                modificadores: [maniaco, veces('Espíritu saiyan')], rasgos: [COMPLEXION, TEMPLE, ESPIRITU, MANIACO],
            },
            {
                name: 'Ascendencia shinjin', original: 'Hybrid Ancestry: Shinjin', description: 'Tienes los rasgos de los shinjin, menos la visión en la oscuridad y el estatus.',
                modificadores: [conjuro('Taumaturgia'), veces('Manos curativas', 'corto')], rasgos: [CARDINAL, MANOS, CREACION],
            },
        ],
    },
    {
        name: 'Majin', original: 'Majin',
        description: 'Genios mágicos e infantiles nacidos de un mal antiguo que ya no recuerdan. Quieren ver mundo y probar toda su cocina. Tipo: de otro mundo. Tamaño Mediano; cambias de altura y peso con cada descanso largo.',
        modificadores: [...comunes(25, 'Alma', [idioma('Demoníaco')]), conjuro('Buenas bayas', { recupera: 'largo' })],
        rasgos: [
            ['Paso firme', 'Una armadura pesada no reduce tu velocidad.'],
            ['Pasaje místico', 'Pasas por huecos de 3 pulgadas. Dejas atrás lo que llevas, salvo el equipo con el que eres competente, que se funde contigo.'],
            REFORMA, DULCES,
        ],
        datos: { equipo: { 'Ropas de viaje': 1, Flauta: 1, Mochila: 1, Petate: 1, 'Bolsa de ingredientes exóticos': 1 }, oro: 10 },
        subrazas: [
            {
                name: 'Majin poderoso', original: 'Mighty Majin', description: 'Guerreros robustos y grandes cocineros que aprovechan su tamaño en el combate.', modificadores: [{ tipo: 'pg_nivel', valor: 1 }],
                rasgos: [['Cuerpo milagroso', 'Un punto de golpe máximo más por nivel.'], ['Resistencia majin', 'Ventaja en las salvaciones de Fuerza, Destreza y Constitución contra conjuros y otros efectos mágicos.']],
            },
            {
                name: 'Majin prodigioso', original: 'Wonder Majin', description: 'Usan la magia extraña de sus antepasados para lanzar conjuros y encandilar criaturas.',
                modificadores: [conjuro('Burla cruel'), conjuro('Risa horrible', { nivel: 3, recupera: 'largo' }), conjuro('Cautivar', { nivel: 5, recupera: 'largo' })],
                rasgos: [['Vudú majin', 'Conoces burla cruel. Desde el nivel 3 lanzas risa horrible y desde el 5 cautivar, una vez cada uno por descanso largo sin gastar espacio. Usas Inteligencia, Sabiduría o Carisma.']],
            },
        ],
    },
    {
        name: 'Namekiano', original: 'Namekian',
        description: 'Sabios pacíficos de un mundo destruido, que ahora cuidan las tierras de las Rocas de Porunga. Altos, delgados, verdes y con antenas. Tipo: alienígena. Tamaño Mediano o Pequeño, a tu elección.',
        modificadores: [...comunes(30, 'Foco', [idioma('Namekiano')]), { tipo: 'habilidad', objetivo: 'percepcion' }, porCompetencia('Restaurar un miembro')],
        rasgos: [
            ['Dedo namekiano', 'En tu turno, tus ataques cuerpo a cuerpo alcanzan 5 pies más.'],
            ['Sentidos namekianos', 'Competencia en Percepción, y oyes al doble de distancia de lo normal.'],
            ['Regeneración rápida', 'Con una acción adicional gastas un dado de golpe y recuperas lo que saques + Constitución. Al hacerlo puedes restaurar un miembro cortado, tantas veces como tu competencia por descanso largo.'],
        ],
        datos: { equipo: { Túnica: 1, Vela: 5, 'Útiles de sanador': 1, Odre: 1 }, oro: 5 },
        subrazas: [
            {
                name: 'Clan del Demonio', original: 'Demon Clan', description: 'Exiliados que practican magia negra, corrompidos por su propia oscuridad.',
                modificadores: [
                    { tipo: 'sentido', objetivo: 'Visión en la oscuridad 120 pies' }, { tipo: 'resistencia', objetivo: 'Necrótico' },
                    conjuro('Encontrar familiar', { recupera: 'largo' }), conjuro('Oscuridad', { recupera: 'largo' }),
                ],
                rasgos: [
                    ['Visión en la oscuridad superior', 'Ves en la oscuridad hasta 120 pies, sin distinguir colores.'],
                    ['Resistencia oscura', 'Resistencia al daño necrótico.'],
                    ['Brujería de Narak', 'Lanzas encontrar familiar y oscuridad, una vez cada uno por descanso largo sin gastar espacio. Usas Inteligencia, Sabiduría o Carisma.'],
                    ['Sensibilidad a la luz solar', 'Desventaja en los ataques y en la Percepción visual si tú o tu objetivo estáis a pleno sol.'],
                ],
            },
            {
                name: 'Clan del Dragón', original: 'Dragon Clan', description: 'La mayoría de los namekianos. Estudian lo arcano y crean Bolas de Dragón.', modificadores: [veces('Manos curativas', 'corto')],
                rasgos: [
                    MANOS,
                    ['Creador de deseos', 'Desde el nivel 5, con 100 días y 750 zeni construyes una estatuilla y 1d6 + 1 bolas de dragón. Al reunirlas, con una acción se invoca un pequeño dragón eterno que concede un deseo: el efecto de un conjuro de nivel 4 o menos, sin pagar sus materiales. Después esperas 1d4 días por nivel del conjuro para empezar otras. Si destruyen al dragón antes de volver a su plano, hay un 50 % de que no puedas crear más.'],
                ],
            },
            {
                name: 'Clan Guerrero', original: 'Warrior Clan', description: 'Los pocos que se encargan de mantener la paz y defender a su especie.',
                modificadores: [porCompetencia('Favor namekiano'), conjuro('Agrandar/Reducir', { nivel: 3, recupera: 'largo' })],
                rasgos: [
                    ['Favor namekiano', 'Si fallas un ataque, una prueba o una salvación, sumas 1 por cada aliado que veas a 30 pies (máximo +5). Tantas veces como tu competencia por descanso largo.'],
                    ['Gran namekiano', 'Desde el nivel 3 lanzas agrandar sobre ti una vez por descanso largo sin gastar espacio. Usas Inteligencia, Sabiduría o Carisma.'],
                ],
            },
        ],
    },
    {
        name: 'Saiyan', original: 'Saiyan',
        description: 'Guerreros de habilidad sin igual, orgullo indomable y apetito feroz. Tipo: alienígena. Tamaño Mediano.',
        modificadores: [...comunes(30, 'Energía', [idioma('Sadalano')]), maniaco, veces('Espíritu saiyan')],
        rasgos: [
            COMPLEXION, TEMPLE, ESPIRITU, MANIACO,
            ['Cola hábil', 'Tu cola alcanza 5 pies y levanta tantas libras como cinco veces tu Fuerza. Puede levantar, soltar, sujetar, empujar, abrir puertas, agarrar a alguien o dar un golpe sin armas, pero no usa armas, escudos ni nada que pida precisión. Si te la cortan, crece en 1d4 + 1 semanas. Conoces la transformación Gran simio desde el nivel 1.'],
        ],
        datos: { equipo: { 'Ropas de viaje': 1, 'Traje de combate': 1, 'Trofeo de un enemigo': 1, 'Raciones (1 día)': 4 }, oro: 5 }, subrazas: [],
    },
    {
        name: 'Shinjin', original: 'Shinjin',
        description: 'El pueblo del núcleo, del que salen los Kaioshin y los Makaioshin. Nacen de los frutos mágicos del árbol kaiju con una chispa divina. Tipo: de otro mundo. Tamaño Mediano o Pequeño, a tu elección.',
        modificadores: [...comunes(30, 'Alma', [idioma('Kai')]), vision, conjuro('Taumaturgia'), veces('Manos curativas', 'corto')],
        rasgos: [VISION, CARDINAL, MANOS, CREACION],
        datos: { equipo: { 'Ropas de calidad': 1, 'Gafas de sol a medida': 1, Flauta: 1, 'Baratija invocable': 1, 'Potara sin magia (par)': 1 }, oro: 10 },
        subrazas: [
            {
                name: 'Kaioshin', original: 'Kaioshin', description: 'Conservas tu chispa divina y te has ganado un lugar en el cosmos.', modificadores: [],
                rasgos: [
                    ['Ser divino', 'No pueden sorprenderte, y tienes ventaja en las salvaciones contra lo que altere tu forma.'],
                    ['Vínculo mental', 'Hablas por telepatía con una criatura que veas a 10 pies por nivel o menos, si entiende algún idioma. Con una acción le permites contestarte durante 1 hora. Solo una criatura a la vez.'],
                ],
            },
            {
                name: 'Makaioshin', original: 'Makaioshin', description: 'Te quitaron la chispa divina y te desterraron a lo más bajo del universo.',
                modificadores: [conjuro('Detectar magia', { recupera: 'largo' }), conjuro('Magnificar gravedad', { recupera: 'largo' }), veces('Escupitajo petrificante')],
                rasgos: [
                    ['Hechicería oscura', 'Lanzas detectar magia y magnificar gravedad, una vez cada uno por descanso largo sin gastar espacio. Usas Inteligencia, Sabiduría o Carisma.'],
                    ['Escupitajo petrificante', 'Con una acción escupes a una criatura a 10 pies: salvación de Constitución (CD 8 + competencia + la característica de Hechicería oscura) o queda apresada hasta el final de tu siguiente turno. Una vez por descanso largo.'],
                ],
            },
        ],
    },
];

const habilidad = (objetivo) => ({ tipo: 'habilidad', objetivo });
const herramienta = (objetivo) => ({ tipo: 'competencia', objetivo });
const eligeIdioma = (cantidad) => ({ tipo: 'elige', clave: 'idiomas', titulo: cantidad > 1 ? 'Idiomas' : 'Idioma', que: 'idioma', cantidad });
const INSTRUMENTOS = ['Gaita', 'Tambor', 'Dulcémele', 'Flauta', 'Laúd', 'Lira', 'Cuerno', 'Flauta de pan', 'Chirimía', 'Viola'];
const tablas = (personalidad, ideales, vinculos, defectos) => [
    ['Rasgos de personalidad', personalidad], ['Ideales', ideales], ['Vínculos', vinculos], ['Defectos', defectos],
].map(([nombre, lista]) => [`Ideas: ${nombre.toLowerCase()}`, lista.map((t, i) => `${i + 1}. ${t}`).join('\n')]);

export const TRASFONDOS = [
    {
        name: 'Agente de la Patrulla Galáctica', original: 'Galactic Patrol Agent',
        description: 'Has mantenido el orden en la Vía Láctea a las órdenes del Rey Galáctico. Rasgo, Policía cósmica: conoces las leyes galácticas y tus contactos te consiguen información o entrada a sitios cerrados al público, dentro de la jurisdicción de la patrulla.',
        modificadores: [
            { tipo: 'elige', clave: 'habilidades', titulo: 'Habilidades del trasfondo', que: 'habilidad', cantidad: 2, opciones: ['acrobacias', 'investigacion', 'interpretacion', 'persuasion'] },
            herramienta('Herramientas de ladrón'), herramienta('Herramientas de manitas'), eligeIdioma(1),
        ],
        equipo: { 'Receptor galáctico': 1, 'Emblema de autoridad': 1, Uniforme: 1, 'Ropas de viaje': 1 }, oro: 20,
        rasgos: tablas(
            ['Me cuesta comunicarme con otras especies.', 'No me gusta quedarme mucho tiempo en un sitio.', 'Me encanta explorar los mundos a los que me destinan.', 'No entiendo las costumbres de este planeta.', 'Doy por hecho que la gente oculta más de lo que cuenta.', 'La gente estúpida me da trabajo.', 'Cumplo a rajatabla las leyes de cada planeta.', 'Me molesta perseguir al mismo criminal más de una vez.'],
            ['Justiciero: el universo está lleno de escoria. (Caótico)', 'Mercenario: cazar forajidos me sube la adrenalina. (Malvado)', 'Pacificador: sin conflicto, el universo perdería el equilibrio. (Bueno)', 'Protector: ayudo a quien no puede ayudarse. (Neutral)', 'Mando: las leyes existen por algo. (Legal)', 'Responsabilidad: este trabajo es quien soy. (Cualquiera)'],
            ['Intento entender a los criminales que capturo.', 'Tengo muchísimos amigos en otros mundos.', 'Sigo todas las leyes de la patrulla.', 'Admiro mucho a un compañero.', 'Mi mejor amigo está en busca y captura.', 'Le debo la vida a otro agente.'],
            ['Actúo como si tuviera más rango del que tengo.', 'Hay planetas a los que me niego a ir.', 'Se me escapan los enemigos listos.', 'Tengo fama de holgazán.', 'Presumo de los criminales que he capturado.', 'Me atribuyo todo el mérito de las misiones.'],
        ),
    },
    {
        name: 'Mentor de artes marciales', original: 'Martial Arts Mentor',
        description: 'Has formado a muchos alumnos con lo que te enseñó tu propio maestro. Rasgo, Alumnos aventajados: al menos uno sigue en contacto contigo y puede darte refugio y descanso si acabasteis bien.',
        modificadores: [habilidad('acrobacias'), habilidad('perspicacia'), { tipo: 'elige', clave: 'instrumento', titulo: 'Instrumento musical', que: 'competencia', cantidad: 1, opciones: INSTRUMENTOS }, eligeIdioma(1)],
        equipo: { 'Tótem de tu escuela': 1, 'Recuerdo de un alumno': 1, Libro: 1, 'Ropas comunes': 1 }, oro: 10,
        rasgos: tablas(
            ['Estoy muy orgulloso de la escuela que he fundado.', 'Mi entrenamiento es tan intenso que a otros les parece absurdo.', 'Solo quien intenta lo absurdo logra lo imposible.', 'Trato a mis alumnos con todo el respeto.', 'Me irrita que no conozcan mi escuela.', 'Hago correr rumores falsos sobre mí.', 'La habilidad no es cuestión de tiempo, sino de determinación.', 'Llevo toda la vida entrenando para una batalla que desconozco.'],
            ['Rebelde: no necesito un arma, yo soy una. (Caótico)', 'Renegado: el dolor es el mejor maestro. (Malvado)', 'Nómada: no se trata de ser mejor, sino de luchar como iguales. (Bueno)', 'Ermitaño: mi rival es mi propio ego. (Neutral)', 'Pacifista: el mejor luchador nunca se enfada. (Legal)', 'Entregado: las artes marciales enseñan a dominar el mal que llevas dentro. (Cualquiera)'],
            ['He levantado un gran dojo del que estoy orgulloso.', 'Nunca dejaré tirado a un alumno.', 'Colecciono reliquias de las artes marciales.', 'Tengo una rivalidad feroz con otra escuela.', 'Quiero superar a un viejo rival.', 'Sigo las tradiciones de mi maestro.'],
            ['Me distraigo con facilidad cuando enseño.', 'Varios de mis alumnos han acabado malheridos.', 'Me cuesta enseñar a los jóvenes.', 'Tengo una obsesión que no tiene nada que ver con las artes marciales.', 'Soy durísimo con quien desaprovecha su potencial.', 'Sigo exigiéndome cuando debería parar.'],
        ),
    },
    {
        name: 'Científico', original: 'Scientist',
        description: 'Te fascinan los mecanismos, los robots y la ingeniería desde pequeño. Rasgo, Manos de mecánico: entiendes el funcionamiento básico de las máquinas y consigues acceso a cualquier taller o garaje.',
        modificadores: [
            habilidad('arcanos'), habilidad('investigacion'),
            { tipo: 'elige', clave: 'herramienta', titulo: 'Herramientas', que: 'competencia', cantidad: 1, opciones: ['Herramientas de herrero', 'Herramientas de manitas'] }, eligeIdioma(2),
        ],
        equipo: { 'Herramientas de manitas': 1, 'Máquina sencilla': 1, Palanca: 1, 'Piezas de repuesto': 1 }, oro: 25,
        rasgos: tablas(
            ['Desconfío de todo.', 'Todo es imposible en teoría hasta que alguien lo demuestra.', 'Tomo notas sin parar.', 'Desmonto cualquier tecnología que no entiendo.', 'Siempre llevo encima aparatos absurdos.', 'Prefiero que nadie sepa cuál es mi mejor obra.', 'Todos somos científicos locos y la vida es el laboratorio.', 'Me da miedo lo que no entiendo.'],
            ['Maníaco: el instinto va más allá del conocimiento. (Caótico)', 'Genio loco: el fin justifica los medios. (Malvado)', 'Erudito: la ciencia lo resuelve todo. (Bueno)', 'Visionario: la ciencia de hoy es la tecnología de mañana. (Neutral)', 'Experto: nunca dejes de preguntar. (Legal)', 'Explorador: en algún sitio hay algo increíble por descubrir. (Cualquiera)'],
            ['Mis inventos son como mi familia.', 'Mis compañeros de trabajo son mi familia.', 'Una vez vi un alienígena, y seguiré inventando hasta volver a verlo.', 'Uno de mis experimentos hirió a alguien. No se repetirá.', 'Todo lo que invento es para ayudar a mi hogar.', 'Invento para ayudar a mis amigos.'],
            ['No pido permiso antes de experimentar.', 'Para mí, las creaciones artificiales no están vivas.', 'Tengo varios proyectos secretos y peligrosos.', 'Algunos de mis experimentos se consideran crueles.', 'Creo saber qué les conviene a los demás.', 'Solo acepto encargos si hay dinero.'],
        ),
    },
];

const mas = (caracteristica) => ({ tipo: 'caracteristica', objetivo: caracteristica, valor: 1 });

// requisito.origen: vale cualquiera de esos orígenes o suborígenes
export const DOTES = [
    {
        name: 'Alas demoníacas', original: 'Demonic Wings', requisito: { origen: ['Clan del Demonio'] }, modificadores: [],
        description: 'Requisito: namekiano del Clan del Demonio. Te salen alas y vuelas 20 pies si no llevas armadura pesada ni vas sobrecargado.',
    },
    {
        name: 'Sacerdote de Dende', original: 'Dende Priest', requisito: { origen: ['Clan del Dragón'] },
        modificadores: [mas('WIS'), conjuro('Curar heridas', { recupera: 'largo', caracteristica: 'WIS' }),
            { tipo: 'elige', clave: 'conjuro', titulo: 'Conjuro de Dende', que: 'conjuro', cantidad: 1, caracteristica: 'WIS', recupera: 'largo', de: { escuelas: ['Abjuración', 'Adivinación'], nivel: 1 } }],
        description: 'Requisito: namekiano del Clan del Dragón. +1 a Sabiduría. Aprendes curar heridas y otro conjuro de nivel 1 de abjuración o adivinación, y lanzas cada uno una vez por descanso largo sin gastar espacio, con Sabiduría.',
    },
    {
        name: 'Campeón dragón', original: 'Dragon Champion', requisito: { origen: ['Clan Guerrero'] }, modificadores: [mas('STR')],
        description: 'Requisito: namekiano del Clan Guerrero. +1 a Fuerza. Reacción cuando atacan a un aliado que ves a 5 pies: te pones en medio y el ataque te da a ti. No puedes si estás derribado, agarrado o apresado.',
    },
    {
        name: 'Peso pesado', original: 'Heavyweight', requisito: { STR: 13 }, modificadores: [mas('STR')],
        description: 'Requisito: Fuerza 13. +1 a Fuerza. Tu peso y lo que puedes cargar, empujar, arrastrar o levantar se duplican. Ventaja en Fuerza para mover objetos y en Atletismo para que no te empujen ni te agarren.',
    },
    {
        name: 'Último recurso', original: 'Last Resort', requisito: { origen: ['Androide'] }, modificadores: [veces('Último recurso')],
        description: 'Requisito: androide. Con una acción detonas el explosivo que llevas dentro y caes a 0 puntos de golpe. Las criaturas a 30 pies hacen una salvación de Destreza (CD 8 + Constitución + competencia): 1d8 de fuerza por nivel tuyo, o la mitad. Una vez por descanso largo.',
    },
    {
        name: 'Poder latente', original: 'Latent Power', requisito: { origen: ['Saiyan', 'Ascendencia saiyan'] }, modificadores: [veces('Poder latente')],
        description: 'Requisito: saiyan. Cuando algo te deja a 0 puntos de golpe sin matarte, te quedas con 1. Una vez por descanso largo.',
    },
    {
        name: 'Venenoso', original: 'Poisonous', requisito: { origen: ['Clan de Freezer'] }, modificadores: [{ tipo: 'resistencia', objetivo: 'Veneno' }, veces('Cola venenosa', 'corto')],
        description: 'Requisito: Clan de Freezer. Ventaja en las salvaciones contra veneno y resistencia al veneno. Cuando impactas con la cola a quien no sea constructo ni muerto viviente, hace una salvación de Constitución (CD 8 + Constitución + competencia) o queda envenenado 1 minuto. Vuelves a tenerlo al tirar iniciativa o con un descanso corto o largo.',
    },
    {
        name: 'Iniciado de la Academia de Transformismo', original: 'Shapeshifting Academy Initiate', modificadores: [conjuro('Disfrazarse', { recupera: 'corto' })],
        description: 'Te conviertes 5 minutos en un objeto sencillo de hasta 5 pies o en una bestia de valor de desafío 0. También aprendes disfrazarse, que así dura 5 minutos. Al usar cualquiera de las dos cosas, no repites hasta un descanso corto o largo.',
    },
    {
        name: 'Ancestro triclope', original: 'Triclops Ancestry', requisito: { origen: ['Terrícola'] },
        modificadores: [{ tipo: 'elige', clave: 'caracteristica', titulo: 'Característica que sube 1', que: 'caracteristica', cantidad: 1, valor: 1, opciones: ['INT', 'WIS', 'CHA'] }, conjuro('Detectar magia')],
        description: 'Requisito: terrícola. Se abre un tercer ojo en tu frente. +1 a Inteligencia, Sabiduría o Carisma. Lanzas detectar magia como ritual, o con tus espacios de conjuro.',
    },
];
