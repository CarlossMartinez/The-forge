// Conjuros del capítulo 3. Las clases van con su nombre de las reglas básicas

const instantaneo = 'Instantáneo';
const c = (name, original, level, school, clases, casting_time, range, components, duration, datos, description) => (
    { name, original, level, school, casting_time, duration, range, components, datos, clases, description });
const mas = (texto) => ` A niveles superiores: ${texto}.`;

export const CONJUROS = [
    c('Golpe de fuerza fulgurante', 'Force-Flash Strike', 0, 'Evocación', ['Bardo', 'Hechicero', 'Brujo', 'Mago'], '1 acción', 'Toque', 'V, S', instantaneo,
        { ataque: 'cuerpo', dano: '1d6', tipo_dano: 'fuerza', escala: 'dano' },
        'Una energía incandescente envuelve tu puño. Ataque de conjuro cuerpo a cuerpo: 1d6 de daño de fuerza, y si la criatura es Grande o menor la empujas hasta 5 pies. El daño sube a 2d6 en el nivel 5, 3d6 en el 11 y 4d6 en el 17.'),
    c('Ráfaga espiritual', 'Spirit Blast', 0, 'Evocación', ['Clérigo', 'Hechicero', 'Mago'], '1 acción', '120 pies', 'V, S', instantaneo,
        { ataque: 'distancia', dano: '2d4', tipo_dano: 'fuerza', escala: 'dano' },
        'Lanzas rayos brillantes desde la punta de los dedos. Ataque de conjuro a distancia: 2d4 de daño de fuerza. El daño sube a 4d4 en el nivel 5, 6d4 en el 11 y 8d4 en el 17.'),
    c('Crear ropa', 'Fabricate Clothing', 1, 'Conjuración', ['Bardo', 'Hechicero', 'Mago'], '1 acción (ritual)', '10 pies', 'V, S, M', instantaneo, null,
        'Creas ropa a medida con el aspecto que quieras. Si eliges a una criatura voluntaria y sin armadura, la lleva puesta al momento. No puedes copiar un traje que nunca hayas visto.'),
    c('Puño colmillo de lobo', 'Wolf Fang Fist', 1, 'Transmutación', ['Druida', 'Explorador', 'Hechicero'], '1 acción', 'Personal', 'V, S', instantaneo,
        { salvacion: 'DEX', mitad: true, dano: '3d4', tipo_dano: 'cortante', por_nivel: '1d4' },
        `Avanzas la mitad de tu velocidad y desatas un torbellino de zarpazos. Las criaturas que elijas a 5 pies hacen una salvación de Destreza: 3d4 de daño cortante, o la mitad.${mas('1d4 más por cada nivel por encima del 1')}`),
    c('Postimagen', 'Afterimage', 2, 'Ilusión', ['Explorador', 'Hechicero', 'Mago'], '1 reacción, cuando te impacta un ataque', 'Personal', 'V, S', instantaneo, null,
        'Dejas una copia ilusoria entre tú y el atacante. El ataque falla y te mueves al momento la mitad de tu velocidad. Eres invisible hasta que te detienes.'),
    c('Rayo Dodon', 'Dodon Ray', 2, 'Evocación', ['Clérigo', 'Hechicero', 'Mago'], '1 acción', '60 pies', 'V, S', instantaneo,
        { salvacion: 'DEX', mitad: true, dano: '3d10', tipo_dano: 'radiante', por_nivel: '1d10' },
        `Disparas con el dedo un rayo de 60 pies de largo y 5 de ancho. Salvación de Destreza: 3d10 de daño radiante y velocidad a la mitad hasta el inicio de tu siguiente turno, o solo la mitad del daño.${mas('1d10 más por cada nivel por encima del 2')}`),
    c('Destello solar', 'Solar Flare', 2, 'Evocación', ['Bardo', 'Clérigo', 'Hechicero', 'Mago'], '1 acción', 'Personal (cono de 15 pies)', 'V, S', instantaneo, { salvacion: 'CON' },
        'Pones los dedos abiertos ante la frente y sueltas un fogonazo. Quienes te vean en un cono de 15 pies superan una salvación de Constitución o quedan cegados 1 minuto. Repiten la salvación al final de cada uno de sus turnos.'),
    c('Bola espiritual', 'Spirit Ball', 2, 'Conjuración', ['Hechicero', 'Mago'], '1 acción', 'Personal (líneas de 15 pies)', 'V, S', instantaneo,
        { salvacion: 'DEX', mitad: true, dano: '6d4', tipo_dano: 'fuerza', por_nivel: '1d4' },
        `Una bola de fuerza recorre cuatro líneas de 15 pies seguidas, en las direcciones que quieras. Las criaturas que elijas en su camino hacen una salvación de Destreza: 6d4 de daño de fuerza, o la mitad. Solo afecta una vez a cada una.${mas('1d4 más por cada nivel por encima del 2')}`),
    c('Disparo disperso', 'Scatter Shot', 3, 'Evocación', ['Hechicero', 'Mago'], '1 acción', 'Personal (línea de 60 pies)', 'V, S', instantaneo,
        { salvacion: 'DEX', mitad: true, dano: '6d6', tipo_dano: 'fuerza', por_nivel: '1d6' },
        `Un rayo de 60 pies de largo y 5 de ancho. Salvación de Destreza: 6d6 de daño de fuerza, o la mitad. Puedes cortarlo antes: por cada 10 pies que le quites (mínimo 10 de largo), apuntas a otra criatura a 20 pies del final, con la misma salvación. Solo afecta una vez a cada una.${mas('1d6 más por cada nivel por encima del 3')}`),
    c('Sable espiritual', 'Spirit Saber', 3, 'Evocación', ['Clérigo', 'Paladín', 'Hechicero'], '1 acción adicional', 'Personal', 'V, S', 'Concentración, hasta 10 minutos',
        { ataque: 'cuerpo', dano: '3d8', tipo_dano: 'fuerza', por_nivel: '1d8', cada: 2 },
        `Das forma a tu energía como una espada en tu mano libre. Eres competente con ella y no pueden quitártela. Hace 3d8 de fuerza y es pesada, de alcance y arrojadiza (30/120 pies). Si la lanzas, vuelve a tu mano al inicio de tu turno.${mas('1d8 más por cada dos niveles por encima del 3')}`),
    c('Disco destructor', 'Destructo Disc', 4, 'Conjuración', ['Hechicero', 'Mago'], '1 acción', '150 pies', 'V, S', instantaneo,
        { salvacion: 'DEX', dano: '6d10+10', tipo_dano: 'cortante', por_nivel: '1d10' },
        `Lanzas un disco de fuerza afilado a una criatura u objeto. Salvación de Destreza o 6d10 + 10 de daño cortante. Si la supera, puedes desviarlo a otro objetivo a 30 pies. Hace el doble de daño a objetos y estructuras, e ignora la resistencia al daño cortante.${mas('1d10 más por cada nivel por encima del 4')}`),
    c('Granada zona infernal', 'Hellzone Grenade', 4, 'Transmutación', ['Hechicero', 'Brujo', 'Mago'], '1 reacción, cuando fallas un ataque de conjuro o alguien supera la salvación que reduce su daño', '150 pies', 'S', 'Concentración, hasta 10 minutos',
        { salvacion: 'CON', mitad: true, dano: '12d6', tipo_dano: 'fuerza', por_nivel: '2d6' },
        `Una esfera invisible de 60 pies de radio recoge la energía que se pierde. Cada conjuro que falle dentro deja motas flotando: 1 + su nivel, y usas tu reacción para recogerla. Cada mota suma 1d6 al daño, hasta 12d6. Con una acción las juntas en un punto y estallan: las criaturas a 20 pies hacen una salvación de Constitución y reciben el daño acumulado, o la mitad. La tirada de la ficha es el máximo.${mas('el máximo sube 2d6 por cada nivel por encima del 4')}`),
    c('Onda Kamehameha', 'Kamehameha Wave', 5, 'Evocación', ['Hechicero'], '1 acción', 'Personal (línea de hasta 150 pies)', 'V, S', instantaneo,
        { salvacion: 'DEX', dano: '4d10+10', tipo_dano: 'fuerza', dano2: '4d6', tipo_dano2: 'fuerza (explosión)', por_nivel: '1d10' },
        `Reúnes tu poder entre las manos y lo sueltas en un rayo de 5 pies de ancho. Cada criatura en su camino supera una salvación de Destreza o recibe 4d10 + 10 de fuerza; quien caiga a 0 queda reducido a cenizas y el rayo sigue. Si algo lo aguanta, el rayo se detiene y estalla: las criaturas a 10 pies hacen una salvación de Destreza, 4d6 de fuerza o la mitad. Quien lo ha detenido falla esa salvación.${mas('1d10 más al primer daño por cada nivel por encima del 5')}`),
    c('Tri-Rayo', 'Tri-Beam', 5, 'Nigromancia', ['Hechicero'], '1 acción', '150 pies (cubo de 20 pies)', 'V, S', instantaneo,
        { salvacion: 'DEX', mitad: true, dano: '5d10+20', tipo_dano: 'fuerza', por_nivel: '1d10' },
        `Una onda devastadora a costa de tu vida: ganas dos niveles de agotamiento (uno si ya tenías alguno) y recibes el doble del nivel del conjuro en daño necrótico. Las criaturas en un cubo de 20 pies hacen una salvación de Destreza: 5d10 + 20 de fuerza y salen empujadas 20 pies, o la mitad y usan su reacción para salir de la zona. Quien choque con algo sólido queda aturdido hasta el final de tu siguiente turno. El terreno y los objetos no mágicos se hacen polvo.${mas('1d10 más por cada nivel por encima del 5')}`),
    c('Onda de contención maligna', 'Evil Containment Wave', 6, 'Abjuración', ['Bardo', 'Clérigo', 'Mago'], '1 acción', '60 pies', 'V, S, M', instantaneo, { salvacion: 'WIS', dano: '15d8', tipo_dano: 'psíquico' },
        'Encierras a una criatura malvada en una vasija de barro sellada con un talismán (materiales de 1.000 zeni). Supera una salvación de Sabiduría, con ventaja si ya la habían encerrado así, o queda atrapada hasta que se quite o destruya el talismán. Si la supera, recibe 15d8 de daño psíquico. Dentro no envejece ni necesita respirar, comer o beber. Cabe una criatura por vasija.'),
    c('Transmisión instantánea', 'Instant Transmission', 6, 'Conjuración', ['Clérigo', 'Hechicero', 'Mago'], '1 acción, o 1 reacción al atacar o lanzar un conjuro a distancia', '90 pies', 'S', instantaneo, null,
        `Con dos dedos en la frente localizas a una criatura que conozcas dentro del alcance, aunque esté en otro plano, y apareces a su lado. Si lo lanzas como reacción, después haces el ataque o el conjuro. Puedes llevar a una criatura voluntaria de tu tamaño o menor que te esté tocando.${mas('90 pies más de alcance por cada nivel por encima del 6')}`),
    c('Liberar potencial', 'Unleash Potential', 7, 'Transmutación', ['Mago'], '8 horas', '10 pies', 'V, S, M', 'Hasta que se disipe', null,
        'Un ritual despierta el poder latente de una criatura voluntaria con Inteligencia 6 o más. Consume una espada larga o un espadón mágicos de rareza muy rara o mayor. Para siempre: +1 a su competencia, 1d4 más de daño con armas, ventaja en iniciativa y en salvaciones contra muerte, y no puede ser hechizada, asustada ni aturdida. Nada puede cambiar su alineamiento. No puedes repetirlo en un año.'),
    c('Puño del dragón', 'Dragon Fist', 8, 'Conjuración', ['Hechicero', 'Mago'], '1 acción', 'Personal (cono de 60 pies)', 'V, S, M', instantaneo,
        { salvacion: 'STR', dano: '2d8', tipo_dano: 'radiante', dano2: '12d6', tipo_dano2: 'perforante (objetivo)' },
        'Sueltas el espíritu de un dragón serpentino (requiere una estatuilla de oro de 10.000 zeni). Las criaturas que elijas en un cono de 60 pies hacen una salvación de Fuerza: 2d8 radiante y caen derribadas, o la mitad. Eliges a una como objetivo: si falla recibe además 12d6 perforante. Si es Grande o menor sale empujada hasta 100 pies, y al chocar ella y la superficie reciben 1d6 por cada 10 pies. Si es Enorme, el dragón la envuelve y estalla: 6d6 radiante más, u 8d6 si es Gargantuesca.'),
    c('Danza de la fusión metamorana', 'Metamoran’s Fusion Dance', 8, 'Transmutación', ['Bardo', 'Hechicero', 'Mago'], '1 minuto', 'Toque', 'V, S', 'Hasta 30 minutos', null,
        'Tú y una criatura voluntaria de tu raza y tamaño os fundís en un solo ser con una prueba conjunta de Carisma (Interpretación). CD según la práctica: 60 sin conocerla, 50 vista una vez, 40 bien explicada, 30 hecha una vez, 20 de vez en cuando y 10 a menudo. La fusión suma los puntos de golpe actuales, junta rasgos, dotes y conjuros, y usa la mejor puntuación de cada característica y el mayor nivel. El daño se reparte al separaros. Si falla, 1d4: 1, dura la mitad; 2, sale enorme y lenta (desventaja en Fuerza, mitad de movimiento); 3, sale escuálida (desventaja en Constitución, mitad de puntos de golpe); 4, salís despedidos 30 pies, no se gasta el espacio y no podéis repetir en 30 minutos.'),
    c('Bomba espiritual', 'Spirit Bomb', 9, 'Conjuración', ['Bardo', 'Druida', 'Hechicero', 'Mago'], '1 acción', 'Personal', 'S, M', 'Concentración, especial', { salvacion: 'DEX', mitad: true, dano: '10d6', tipo_dano: 'fuerza' },
        'Reúnes sobre ti la energía vital del mundo. Empieza en 10d6 y cada turno, con una acción, suma 10d6 más. El máximo es la base del entorno (selva 40d6, bosque u océano 30d6, colinas 20d6, montaña o desierto 15d6, tierra muerta 10d6) más la de la población que quiera ayudar en 50 millas (gran ciudad 40d6, pueblo 30d6, aldea 20d6, caravana 10d6). Mide en pies la mitad de sus dados. Con una acción la lanzas a un punto a 1 milla: las criaturas en una esfera del doble de su tamaño hacen una salvación de Destreza y reciben todo el daño de fuerza, o la mitad. Las malvadas tienen desventaja; las buenas, ventaja y resistencia. Se pierde si pasas un turno sin usarla o te alejas más de 30 pies. No puedes sacar energía del mismo sitio en 30 días. La tirada de la ficha es la inicial.'),
];

/**
 * El manual los da a un origen, una clase o una subclase, pero vienen en otros libros y no están en las reglas básicas.
 * Sin clases: solo los tiene quien los recibe así.
 */
export const DE_OTROS_LIBROS = [
    c('Picadura drenante', 'Sapping Sting', 0, 'Nigromancia', [], '1 acción', '30 pies', 'V, S', instantaneo, { salvacion: 'CON', dano: '1d4', tipo_dano: 'necrótico', escala: 'dano' },
        'Una criatura que ves supera una salvación de Constitución o recibe 1d4 necrótico y cae derribada. El daño sube a 2d4 en el nivel 5, 3d4 en el 11 y 4d4 en el 17.'),
    c('Palabra radiante', 'Word of Radiance', 0, 'Evocación', [], '1 acción', '5 pies', 'V, M', instantaneo, { salvacion: 'CON', dano: '1d6', tipo_dano: 'radiante', escala: 'dano' },
        'Las criaturas que elijas a tu alcance superan una salvación de Constitución o reciben 1d6 radiante. El daño sube a 2d6 en el nivel 5, 3d6 en el 11 y 4d6 en el 17.'),
    c('Magnificar gravedad', 'Magnify Gravity', 1, 'Transmutación', [], '1 acción', '60 pies', 'V, S', '1 ronda', { salvacion: 'CON', mitad: true, dano: '2d8', tipo_dano: 'fuerza', por_nivel: '1d8' },
        `La gravedad aumenta en 10 pies de radio. Salvación de Constitución: 2d8 de fuerza y velocidad a la mitad hasta el final de su siguiente turno, o solo la mitad del daño.${mas('1d8 más por cada nivel por encima del 1')}`),
    c('Don de celeridad', 'Gift of Alacrity', 1, 'Adivinación', [], '1 minuto', 'Toque', 'V, S', '8 horas', null, 'Una criatura voluntaria suma 1d8 a sus tiradas de iniciativa.'),
    c('Golpe del céfiro', 'Zephyr Strike', 1, 'Transmutación', [], '1 acción adicional', 'Personal', 'V', 'Concentración, hasta 1 minuto', null,
        'No provocas ataques de oportunidad al moverte. Una vez antes de que acabe, tienes ventaja en un ataque con arma, que hace 1d8 más de fuerza, y ganas 30 pies de velocidad ese turno.'),
    c('Aliento de dragón', 'Dragon’s Breath', 2, 'Transmutación', [], '1 acción adicional', 'Toque', 'V, S, M', 'Concentración, hasta 1 minuto', { salvacion: 'DEX', mitad: true, dano: '3d6', por_nivel: '1d6' },
        `Una criatura voluntaria puede exhalar con su acción un cono de 15 pies de ácido, frío, fuego, relámpago o veneno. Salvación de Destreza: 3d6, o la mitad.${mas('1d6 más por cada nivel por encima del 2')}`),
    c('Corona de locura', 'Crown of Madness', 2, 'Encantamiento', [], '1 acción', '120 pies', 'V, S', 'Concentración, hasta 1 minuto', { salvacion: 'WIS' },
        'Un humanoide supera una salvación de Sabiduría o queda hechizado: en su turno ataca antes de moverse a quien tú digas. Cada turno gastas tu acción para mantenerlo, y él repite la salvación al final de los suyos.'),
    c('Bolsillo de muñeca', 'Wristpocket', 2, 'Conjuración', [], '1 acción (ritual)', 'Personal', 'S', 'Concentración, hasta 1 hora', null, 'Un objeto de tu mano, de hasta 5 libras, desaparece a otro espacio. Vuelve cuando quieras con una acción, o al acabar el conjuro.'),
    c('Siesta', 'Catnap', 3, 'Encantamiento', [], '1 acción', '30 pies', 'S, M', '10 minutos', null, `Hasta tres criaturas voluntarias duermen. Si nadie las despierta, al acabar ganan un descanso corto. No pueden repetirlo hasta un descanso largo.${mas('una criatura más por cada nivel por encima del 3')}`),
    c('Paso del trueno', 'Thunder Step', 3, 'Conjuración', [], '1 acción', '90 pies', 'V', instantaneo, { salvacion: 'CON', mitad: true, dano: '3d10', tipo_dano: 'trueno', por_nivel: '1d10' },
        `Te teletransportas a un sitio que ves, con una criatura voluntaria a 5 pies si quieres. Quienes estén a 10 pies de donde te vas hacen una salvación de Constitución: 3d10 de trueno, o la mitad.${mas('1d10 más por cada nivel por encima del 3')}`),
    c('Arma elemental', 'Elemental Weapon', 3, 'Transmutación', [], '1 acción', 'Toque', 'V, S', 'Concentración, hasta 1 hora', null, 'Un arma no mágica tiene +1 a los ataques y hace 1d4 más de ácido, frío, fuego, relámpago o trueno. A niveles superiores: +2 y 2d4 con nivel 5, +3 y 3d4 con nivel 7.'),
    c('Hechizar monstruo', 'Charm Monster', 4, 'Encantamiento', [], '1 acción', '30 pies', 'V, S', '1 hora', { salvacion: 'WIS' }, `Una criatura supera una salvación de Sabiduría, con ventaja si lucháis contra ella, o queda hechizada y te trata como a un conocido hasta que le hagáis daño. Al acabar sabe que la hechizaste.${mas('una criatura más por cada nivel por encima del 4')}`),
    c('Potenciar habilidad', 'Skill Empowerment', 5, 'Transmutación', [], '1 acción', 'Toque', 'V, S, M', 'Concentración, hasta 1 hora', null, 'Una criatura voluntaria dobla su bonificador por competencia con una habilidad en la que ya sea competente.'),
    c('Paso lejano', 'Far Step', 5, 'Conjuración', [], '1 acción adicional', 'Personal', 'V', 'Concentración, hasta 1 minuto', null, 'Te teletransportas hasta 60 pies a un sitio que ves, y puedes repetirlo con una acción adicional en cada turno.'),
    c('Golpe del viento de acero', 'Steel Wind Strike', 5, 'Conjuración', [], '1 acción', '30 pies', 'S, M', instantaneo, { ataque: 'cuerpo', dano: '6d10', tipo_dano: 'fuerza' }, 'Desapareces y golpeas hasta a cinco criaturas que veas: un ataque de conjuro cuerpo a cuerpo contra cada una, 6d10 de fuerza. Después apareces a 5 pies de una de ellas.'),
    c('Desvío temporal', 'Temporal Shunt', 5, 'Transmutación', [], '1 reacción, cuando una criatura que ves ataca o lanza un conjuro', '120 pies', 'V, S', '1 ronda', { salvacion: 'WIS' }, `La criatura supera una salvación de Sabiduría o desaparece en el tiempo hasta el inicio de su siguiente turno, y pierde el ataque o el conjuro. No recuerda nada.${mas('una criatura más a 30 pies por cada nivel por encima del 5')}`),
    c('Ola destructiva', 'Destructive Wave', 5, 'Evocación', [], '1 acción', 'Personal (radio de 30 pies)', 'V', instantaneo, { salvacion: 'CON', mitad: true, dano: '5d6', tipo_dano: 'trueno', dano2: '5d6', tipo_dano2: 'radiante o necrótico' },
        'Golpeas el suelo. Quienes elijas a 30 pies hacen una salvación de Constitución: 5d6 de trueno, 5d6 radiante o necrótico y caen derribados, o la mitad del daño.'),
];

// Tabla «Técnicas y conjuros»: nombre en las reglas básicas => título de la técnica
export const TECNICAS = {
    'Campo antimagia': 'Campo sellador de ki', 'Mano arcana': 'Garra del desastre', Intermitencia: 'Movimiento psíquico', Desenfocar: 'Superpostimagen', 'Manos ardientes': 'Bomba en carrera',
    Creación: 'Materialización', 'Puerta dimensional': 'Agujero de gusano', Desintegrar: 'Destrucción', Terremoto: 'Pulso sísmico', 'Descarga de fuego': 'Cañón de energía', 'Jaula de fuerza': 'Jaula de gravedad',
    'Ráfaga de viento': 'Onda de choque', Acelerar: 'Embestida a alta velocidad', 'Inmovilizar persona': 'Atadura de energía', 'Armadura de mago': 'Escudo de energía', 'Proyectil mágico': 'Ráfaga de energía consecutiva',
    'Enjambre de meteoritos': 'Meteoro de la muerte', 'Rayo abrasador': 'Meteoro explosivo', Estallido: 'Impacto de gravedad', 'Detener el tiempo': 'Salto temporal', 'Toque vampírico': 'Drenaje de energía', Telaraña: 'Hilos psíquicos',
};
