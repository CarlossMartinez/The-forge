// Objetos mágicos (capítulo 4) y lo que dan los orígenes y los trasfondos al empezar

const equipo = (name, description, weight = null, value = null) => ({ name, description, type: 'Equipo', rarity: 'Common', weight, value, datos: null, modificadores: [] });
const maravilla = (name, original, rarity, description, datos = null, modificadores = []) => ({ name, original, description, type: 'Objeto maravilloso', rarity, weight: null, value: null, datos, modificadores });
const arma = (name, original, rarity, description, base, bono) => ({ name, original, description, type: 'Arma', rarity, weight: null, value: null, datos: { base, bono, sintonizacion: true }, modificadores: [] });
const senzu = (tamano, original, rarity, cura) => maravilla(`Semilla senzu ${tamano}`, `Senzu Bean, ${original}`, rarity, `Recuperas ${cura} y quedas alimentado un día. Se acaban todos tus estados, se curan tus heridas y termina cualquier reducción de características o de puntos de golpe máximos.`);

export const EQUIPO = [
    equipo('Cápsula dyno', 'Cápsula numerada que guarda un objeto grande. Con una acción pulsas el botón y la lanzas hasta 60 pies: al caer suelta lo que lleva dentro. La etiqueta o un conjuro de identificar dicen qué es. Puede llevar un aerocoche, una moto, un refugio, un avión, comida, armas... o estar vacía. El contenido lo decide el DM.'),
    equipo('Baratija invocable', 'Una baratija que aparece en tu mano libre cuando quieres.'),
    equipo('Bolsa de ingredientes exóticos', 'Ingredientes de muchos mundos para cocinar.', 5),
    equipo('Emblema de autoridad', 'Te identifica como agente de la Patrulla Galáctica.'),
    equipo('Emblema de tu creador', 'El símbolo de la organización que te creó.'),
    equipo('Gafas de sol a medida', 'Hechas para ti.'),
    equipo('Máquina sencilla', 'Una de tus primeras creaciones.', 2),
    equipo('Piezas de repuesto', 'Un surtido de piezas para reparar y construir.', 3),
    equipo('Planos de tu cuerpo', 'Un estuche con tus propios esquemas, o un recuerdo de tu vida antes de las mejoras.', 1),
    equipo('Potara sin magia (par)', 'Los pendientes que muestran que eres un shinjin.'),
    equipo('Receptor galáctico', 'Comunicador que se lleva en una oreja o en las dos.'),
    equipo('Recuerdo de la infancia', 'Una baratija que guardas desde pequeño.'),
    equipo('Recuerdo de un alumno', 'Un regalo de alguien a quien enseñaste.'),
    equipo('Tótem de tu escuela', 'La insignia de tu profesión.'),
    equipo('Trofeo de un enemigo', 'Una baratija que le quitaste a un enemigo vencido.'),
    equipo('Uniforme', 'El uniforme de la patrulla.', 4),
];

// Las armas mágicas copian los datos de su arma base, y el traje, los de una coraza
export const COMO_CORAZA = { name: 'Traje de combate', description: 'Traje ajustado de los guerreros saiyan. Protege como una coraza.' };

export const MAGICOS = [
    maravilla('Cinturón de campeón', 'Championship Belt', 'Uncommon', 'El premio de los campeones de artes marciales. +5 a Persuasión e Intimidación con artistas marciales mientras lo llevas.'),
    arma('Tenedor demoníaco', 'Demon Fork', 'Rare', 'Tridente con +1 al ataque y al daño. Contra celestiales hace 2d6 más, y no recuperan puntos de golpe hasta el inicio de tu siguiente turno.', 'Tridente', 1),
    maravilla('Radar del Dragón', 'Dragon Ball Locator', 'Rare', 'Con una acción sabes si hay una Bola de Dragón a 1 milla o menos. Solo funciona en el Plano Material.'),
    maravilla('Set de saibaman', 'Saibamen Set', 'Uncommon', 'Lleva 1d4 semillas. Plantada en suelo fértil, cada una da en 1 a 6 asaltos un saibaman adulto que os obedece. Tira su iniciativa; sin órdenes, esquiva y evita el peligro.'),
    maravilla('Microbanda', 'Micro Band', 'Uncommon', 'Con una acción adicional pulsas su esfera y te afecta agrandar/reducir. Se corta al volver a pulsar. Tras 1 minuto de uso en total, no funciona hasta el amanecer.', { sintonizacion: true }),
    maravilla('Rastreador', 'Scouter', 'Uncommon', 'Mide el poder de los demás. Con él lanzas mensaje a otro rastreador a 500 pies. Con una acción adicional analizas a una criatura que ves a 120 pies: su tipo, su Nivel de Poder y si tiene más de la mitad de sus puntos de golpe, menos o justo la mitad.', { sintonizacion: true }),
    arma('Bastón mágico', 'Power Pole', 'Rare', 'De madera roja mística, con +1 al ataque y al daño. Con una acción adicional se alarga hasta 50 pies para trepar por él y aguanta 4.000 libras. Con otra, vuelve a su tamaño.', 'Bastón', 1),
    maravilla('Ocarina del heroísmo', 'Ocarina of Heroism', 'Very Rare', 'Solo la sintoniza un héroe, y le sirve de foco. Mientras la toca está bajo el efecto de faro de esperanza.', { sintonizacion: true }),
    maravilla('Fruto de los dioses', 'Fruit of the Gods', 'Legendary', 'Un humanoide que lo come tiene durante 1 minuto Fuerza 25, 100 puntos de golpe temporales y dos ataques con la acción de atacar, si no tenía ya un ataque adicional. Después sufre un nivel de agotamiento.'),
    maravilla('Potara (par)', 'Potara', 'Legendary', 'Quien lleva un pendiente lanza a voluntad la danza de la fusión metamorana sobre quien lleva el otro: se funden al momento, sin prueba y con el doble de duración. Si uno es shinjin o celestial, la fusión es permanente y solo la deshace un deseo. No vuelve a funcionar hasta el amanecer. Si se rompe uno, el otro pierde la magia.'),
    senzu('diminuta', 'Tiny', 'Uncommon', 'un cuarto de tus puntos de golpe máximos'),
    senzu('pequeña', 'Small', 'Rare', 'un tercio de tus puntos de golpe máximos'),
    senzu('mediana', 'Medium', 'Very Rare', 'la mitad de tus puntos de golpe máximos'),
    senzu('grande', 'Large', 'Legendary', 'todos tus puntos de golpe'),
    arma('Espada Z', 'Zeta Sword', 'Artifact', 'Espada larga de los reinos sagrados con +3 al ataque y al daño. Es consciente (INT 18, SAB 20, CAR 18): dentro vive un kaioshin orgulloso que habla contigo por telepatía. Una vez al día, un ataque alcanza 120 pies. Tiene 10 cargas y recupera 1d6 + 4 al amanecer: rayo guía (1), clarividencia (3) o palabra de regreso (6), CD 18. Tiene además una propiedad beneficiosa mayor y otra menor al azar. Solo se destruye petrificada por un makaioshin y golpeada contra un cubo de katchin.', 'Espada larga', 3),
    maravilla('Bola de Dragón', 'Dragon Ball', 'Artifact', 'Esfera de cristal naranja con entre una y siete estrellas, de 3 pulgadas y 2 libras. Sola no tiene poder, y brilla a 15 pies de otra. Con las siete, una acción invoca a Shenron, que concede un deseo como el conjuro. No revive a quien murió de forma natural ni a quien ya revivió una vez. Después se vuelven piedra y se dispersan un año.'),
];

// De las reglas básicas solo queda el equipo corriente y las pociones de curación, que el manual nombra
export const seQueda = (o) => o.rarity === 'Common' || o.name.startsWith('Poción de curación');
