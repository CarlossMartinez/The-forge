import { CARACTERISTICA_MAXIMA, competencia, entre, escalon, espacios, EXPERIENCIA, NIVEL_MAXIMO, nivelMaximoDeConjuro, preparados, siglasDe, suma } from './dnd5e.js';
import { falla } from './errores.js';
import { Ficha } from './ficha.js';
import { CLASES, CONJUROS, daSiemprePreparados, DOTES, rasgosHasta } from './manual.js';
import { anadeConjurosDeSubclase, fichaDe, monta, ponConjuro, siglasDeId } from './personaje.js';

/**
 * Sube un nivel a un personaje con las reglas de D&D 5e. Es la misma lógica que back-forge/app/Services/SubidaDeNivel.php:
 * opciones() dice qué se gana y qué hay que elegir; aplica() comprueba lo elegido contra eso mismo y lo cambia.
 */
export class SubidaDeNivel {
    constructor(personaje) {
        this.personaje = personaje;
        this.pj = monta(personaje);
        this.ficha = new Ficha(this.pj, { conObjetos: false });
        this.niveles = new Map(this.pj.clases.map((c) => [c.clase.id, c.level]));
    }

    get nivelActual() {
        return suma([...this.niveles.values()]);
    }

    get nivelNuevo() {
        return this.nivelActual + 1;
    }

    opciones(claseId = null, subclaseId = null) {
        if (this.nivelNuevo > NIVEL_MAXIMO) falla('El personaje ya tiene el nivel máximo.');

        const clases = this.#clasesDisponibles();
        const principal = [...this.niveles].reduce((a, b) => (!a || b[1] > a[1] ? b : a), null)?.[0] ?? clases[0].id;
        const elegida = clases.find((c) => c.id === (claseId ?? principal)) ?? falla('Esa clase no está en el manual.');
        if (!elegida.disponible) falla(elegida.motivo);

        const clase = CLASES.get(elegida.id);
        const nivel = elegida.nivel + 1;
        const { reglas } = clase;

        // Subclase: la que ya tiene o la que está eligiendo ahora
        let subclase = this.pj.clases.find((c) => c.clase === clase)?.subclase ?? null;
        const eligeSubclase = !subclase && nivel >= reglas.subclass_level;
        const subclases = eligeSubclase ? clase.subclases : [];
        if (subclaseId) subclase = subclases.find((s) => s.id === subclaseId) ?? falla('No puedes elegir esta subclase.');

        const mejora = reglas.asi_levels.includes(nivel);
        const necesaria = EXPERIENCIA[this.nivelNuevo];
        const breve = ({ id, name, description, manual_code }) => ({ id, name, description, manual_code });

        return {
            nivel_actual: this.nivelActual, nivel_nuevo: this.nivelNuevo,
            competencia: { antes: competencia(this.nivelActual), despues: competencia(this.nivelNuevo) },
            experiencia: { actual: this.pj.experience, necesaria, suficiente: this.pj.experience >= necesaria },
            clases,
            clase: { id: clase.id, name: clase.name, nivel, hit_die: clase.hit_die, media: entre(clase.hit_die, 2) + 1 },
            mod_constitucion: this.ficha.mod('CON'),
            subclase: { actual: subclase && { id: subclase.id, name: subclase.name }, elegir: eligeSubclase, opciones: subclases.map(breve) },
            mejora: {
                elegir: mejora, maximo: CARACTERISTICA_MAXIMA,
                // Con los bonos de raza, dotes...: son los valores que cuentan para el máximo
                caracteristicas: mejora ? this.pj.stats.map((s) => ({ id: s.id, name: s.name, value: this.ficha.valor(s.siglas) })) : [],
                dotes: mejora ? [...DOTES.values()].filter((d) => !this.pj.feats.some((f) => f.id === d.id) && this.#cumple(d.requisito)).map(breve) : [],
            },
            rasgos: this.#rasgosNuevos(clase, subclase, nivel),
            escalas: Object.entries(reglas.escalas)
                .map(([nombre, tabla]) => ({ nombre, antes: escalon(tabla, nivel - 1, null), despues: escalon(tabla, nivel, null) }))
                .filter((e) => e.antes !== e.despues),
            hechizos: this.#hechizos(clase, subclase, nivel),
            espacios: { antes: espacios(this.#lanzadores()), despues: espacios([...this.#lanzadores(clase), [reglas.caster, nivel]]) },
        };
    }

    aplica(datos) {
        const { personaje } = this;
        const opciones = this.opciones(datos.clase_id, datos.subclass_id);
        if (opciones.subclase.opciones.length && !datos.subclass_id) falla('A este nivel tienes que elegir una subclase.');

        const puntos = validaMejora(opciones.mejora, datos.mejora);
        const { aprendidos, olvidado } = validaHechizos(opciones.hechizos, datos);
        const { hit_die, media, id: claseId, nivel } = opciones.clase;
        const tirada = datos.hp_metodo === 'media' ? media : Number(datos.hp_tirada);
        if (!Number.isInteger(tirada) || tirada < 1 || tirada > hit_die) falla(`La tirada tiene que estar entre 1 y ${hit_die}.`);

        for (const [id, n] of puntos) personaje.stats[siglasDeId(id)] += n;
        if (datos.mejora?.feat_id) personaje.feats.push(datos.mejora.feat_id);
        const fila = personaje.clases.find((c) => c.id === claseId);
        if (fila) Object.assign(fila, { level: nivel, subclass_id: datos.subclass_id ?? fila.subclass_id });
        else personaje.clases.push({ id: claseId, level: nivel, subclass_id: datos.subclass_id ?? null });
        personaje.passives.push(...opciones.rasgos.map((r) => r.id));
        personaje.level = opciones.nivel_nuevo;

        // Con el nivel, los rasgos y la dote ya puestos se ve cuánto cambian la Constitución y los PG por nivel.
        // Como mínimo se gana 1. Si sube el modificador de Constitución, cuenta también para los niveles anteriores
        const despues = fichaDe(personaje, { conObjetos: false });
        const mod = despues.mod('CON');
        const hp = Math.max(1, tirada + mod) + (mod - this.ficha.mod('CON')) * opciones.nivel_actual;
        const porNivel = despues.hpPorNivel() * opciones.nivel_nuevo - this.ficha.hpPorNivel() * opciones.nivel_actual;
        personaje.hp_max += hp;
        personaje.hp_current += hp + porNivel;

        if (olvidado) personaje.spells = personaje.spells.filter((s) => s.id !== olvidado);
        // Los trucos y los conjuros "conocidos" están siempre listos; el resto se prepara cada día
        for (const h of aprendidos) ponConjuro(personaje, h.id, h.level === 0 || opciones.hechizos.modo === 'known');
        anadeConjurosDeSubclase(personaje);
    }

    // Conjuros que puede añadir a la ficha sin subir de nivel (preparar otros, copiar en el libro...)
    conjurosDisponibles() {
        const todos = this.pj.clases.flatMap(({ clase, subclase, level }) => {
            const h = this.#hechizos(clase, subclase, level);
            return h ? [...h.opciones, ...h.siempre] : [];
        });
        return ordenados([...new Map(todos.map((h) => [h.id, h])).values()]);
    }

    // Comprueba los conjuros elegidos al crear un personaje de nivel 1 y devuelve los que aprende
    conjurosIniciales(claseId, subclaseId, ids) {
        return validaHechizos(this.opciones(claseId, subclaseId).hechizos, { hechizos: ids }).aprendidos;
    }

    // Las clases que ya tiene (siempre puede seguir con ellas) y las que puede añadir como multiclase
    #clasesDisponibles() {
        const actuales = this.pj.clases.map((c) => c.clase);
        const falta = actuales.map((c) => this.#requisitoQueFalta(c)).find(Boolean) ?? null;
        const opcion = (clase, motivo) => ({
            id: clase.id, name: clase.name, manual_code: clase.manual_code, nivel: this.niveles.get(clase.id) ?? 0, disponible: !motivo, motivo,
        });
        return [
            ...actuales.map((c) => opcion(c, null)),
            // El primer nivel de todos no es multiclase
            ...[...CLASES.values()].filter((c) => !actuales.includes(c)).map((c) => opcion(c, actuales.length ? falta ?? this.#requisitoQueFalta(c) : null)),
        ];
    }

    // Requisito de una dote: { origen: [uno de estos], [siglas]: mínimo }
    #cumple(requisito) {
        const { origen, ...minimos } = requisito ?? {};
        return (!origen || origen.some((o) => [this.pj.race?.name, this.pj.subrace?.name].includes(o)))
            && Object.entries(minimos).every(([siglas, minimo]) => this.ficha.valor(siglas) >= minimo);
    }

    // Requisitos de multiclase: basta con cumplir uno de los grupos
    #requisitoQueFalta({ name, reglas: { multiclass: grupos } }) {
        const cumple = (grupo) => Object.entries(grupo).every(([siglas, minimo]) => this.ficha.valor(siglas) >= minimo);
        if (!grupos.length || grupos.some(cumple)) return null;
        const texto = grupos.map((g) => Object.entries(g).map(([siglas, minimo]) => `${siglas} ${minimo}`).join(' y ')).join(' o ');
        return `Para multiclase, ${name} requiere ${texto}.`;
    }

    // Todos los que le tocan hasta este nivel y no tiene, así se recuperan los que faltaran de niveles anteriores
    #rasgosNuevos(clase, subclase, nivel) {
        const todos = [...rasgosHasta(clase, nivel), ...rasgosHasta(subclase, nivel)].filter((r) => !this.personaje.passives.includes(r.id));
        // De los repetidos vale el primero
        return [...new Map(todos.toReversed().map((r) => [r.id, r])).values()].reverse().toSorted((a, b) => a.nivel - b.nivel)
            .map(({ id, name, description, nivel: desde }) => ({ id, name, description, nivel: desde }));
    }

    // Tipo de lanzador y nivel de cada clase que ya tiene
    #lanzadores(menos) {
        return this.pj.clases.filter((c) => c.clase !== menos).map((c) => [c.clase.reglas.caster, c.level]);
    }

    /**
     * Trucos y conjuros que puede aprender. Un límite null es "sin límite": la clase los prepara de toda su lista.
     */
    #hechizos(clase, subclase, nivel) {
        const { caster, cantrips, spells, spell_mode: modo, ability } = clase.reglas;
        if (!caster) return null;

        const nivelMaximo = nivelMaximoDeConjuro(caster, nivel);
        const disponibles = ordenados([...CONJUROS.values()].filter((s) => s.level <= nivelMaximo
            && (s.clases.includes(clase.id) || (subclase && s.subclases.includes(subclase.id)))));
        const mios = new Set(this.personaje.spells.map((s) => s.id));
        const conocidos = disponibles.filter((s) => mios.has(s.id));
        const nuevos = disponibles.filter((s) => !mios.has(s.id));

        // Lo que se gana en este nivel, más lo que le faltara de los anteriores
        const limite = (tabla, yaTiene) => {
            if (!tabla) return null;
            const total = escalon(tabla, nivel);
            return Math.max(0, total - escalon(tabla, nivel - 1), total - yaTiene);
        };
        const trucos = limite(cantrips, conocidos.filter((s) => s.level === 0).length);
        const conjuros = nivelMaximo ? limite(spells, conocidos.filter((s) => s.level > 0).length) : 0;
        if (trucos === 0 && conjuros === 0 && !nivelMaximo) return null;

        // Los de dominio o juramento vienen con el nivel: no se eligen
        const viene = (s) => daSiemprePreparados(clase, subclase) && s.subclases.includes(subclase.id);
        const resumen = (lista) => lista.map(({ id, name, description, level, school, manual_code, datos }) => ({ id, name, description, level, school, manual_code, datos }));
        const caracteristica = siglasDe(ability ?? clase.spellcasting_ability ?? 'INT');
        const mod = this.ficha.mod(caracteristica);

        return {
            modo, nivel_maximo: nivelMaximo, trucos, conjuros,
            opciones: resumen(nuevos.filter((s) => !viene(s))), siempre: resumen(nuevos.filter(viene)),
            // La característica va aparte porque puede subir en este mismo nivel
            preparados: modo === 'known' ? null : { caracteristica, antes: preparados(caster, nivel - 1, mod), despues: preparados(caster, nivel, mod) },
            // Quien tiene un número fijo de conjuros conocidos puede cambiar uno en cada nivel
            cambiables: modo === 'known' ? resumen(conocidos.filter((s) => s.level > 0)) : [],
        };
    }
}

const ordenados = (conjuros) => conjuros.toSorted((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));

// => [[id de la característica, puntos que sube], ...]
function validaMejora(opcion, mejora) {
    const dote = mejora?.feat_id ?? null;
    const puntos = (mejora?.caracteristicas ?? []).map((c) => [c.id, c.puntos]);

    if (!opcion.elegir) {
        if (dote || puntos.length) falla('A este nivel no hay mejora de característica.');
        return [];
    }
    if (dote) {
        if (puntos.length) falla('Elige una dote o una mejora de característica, no las dos.');
        if (!opcion.dotes.some((d) => d.id === dote)) falla('No puedes elegir esta dote.');
        return [];
    }

    // Si ya no hay nada que mejorar no se puede exigir
    const margen = new Map(opcion.caracteristicas.map((s) => [s.id, Math.max(0, CARACTERISTICA_MAXIMA - s.value)]));
    const aRepartir = Math.min(2, suma([...margen.values()]));
    if (suma(puntos.map(([, n]) => n)) !== aRepartir) falla(`Reparte ${aRepartir} puntos de característica o elige una dote.`);
    if (puntos.some(([id, n]) => n > (margen.get(id) ?? 0))) falla(`Ninguna característica puede pasar de ${CARACTERISTICA_MAXIMA} con esta mejora.`);
    return puntos;
}

function validaHechizos(opcion, { hechizos: ids = [], hechizo_olvidado: olvidado = null }) {
    if (!opcion) {
        if (ids.length || olvidado) falla('A este nivel no aprendes hechizos.');
        return { aprendidos: [], olvidado: null };
    }

    const aprendidos = opcion.opciones.filter((h) => ids.includes(h.id));
    if (aprendidos.length !== ids.length) falla('Has elegido un hechizo que no puedes aprender.');
    if (olvidado && !opcion.cambiables.some((h) => h.id === olvidado)) falla('No puedes cambiar ese hechizo.');

    const conjuros = aprendidos.filter((h) => h.level > 0).length;
    if (olvidado && !conjuros) falla('Para olvidar un hechizo tienes que aprender otro en su lugar.');
    if (opcion.trucos !== null && aprendidos.length - conjuros > opcion.trucos) falla(`Puedes aprender ${opcion.trucos} trucos como máximo.`);
    const maximo = opcion.conjuros === null ? null : opcion.conjuros + (olvidado ? 1 : 0);
    if (maximo !== null && conjuros > maximo) falla(`Puedes aprender ${maximo} conjuros como máximo.`);
    return { aprendidos, olvidado };
}
