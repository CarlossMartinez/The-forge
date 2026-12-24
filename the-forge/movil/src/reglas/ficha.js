import { CARACTERISTICA_MAXIMA, competencia, entre, escalon, espacios, modificador, nivelMaximoDeConjuro, pacto, preparados, siglasDe, suma } from './dnd5e.js';
import { conjurosDe, IDIOMAS as IDIOMAS_DEL_MANUAL } from './manual.js';
import { CARACTERISTICAS, HABILIDADES, valorDe } from './modificadores.js';
import { opcionesDeTirada } from './tirada.js';

/**
 * Calcula todos los números de la ficha a partir de lo que tiene el personaje. No guarda nada.
 * Es la misma lógica que back-forge/app/Services/FichaCalculada.php: si cambia una, hay que cambiar la otra
 * (movil/tests/servidor.test.js compara las dos con fichas hechas por el servidor).
 * El personaje llega ya montado: ver monta() en personaje.js.
 * Lo que solo usa el manual de Dragon Ball no está en el servidor: arte, conjuro, dote, recurso_extra, distinta, sube_maximo,
 * objetivo2, sin_destreza, mitad_de y los golpes sin armas con otra característica.
 */

const PACTO = 'Espacios de pacto';
const IDIOMAS = IDIOMAS_DEL_MANUAL ?? [
    'Común', 'Enano', 'Élfico', 'Gigante', 'Gnomo', 'Goblin', 'Mediano', 'Orco',
    'Abisal', 'Celestial', 'Dracónico', 'Habla profunda', 'Infernal', 'Infracomún', 'Primordial', 'Silvano',
];

const unicos = (lista) => [...new Set(lista)];
// El primero con el valor más alto
const mejor = (lista, valor) => lista.reduce((a, b) => (a === undefined || valor(b) > valor(a) ? b : a), undefined);

// Los espacios de conjuro que tiene en total: { [nivel de conjuro]: cuántos }
export const espaciosDe = (pj) => espacios(pj.clases.map((c) => [c.clase.reglas.caster, c.level]));

export class Ficha {
    mods = [];
    elecciones = [];

    // Al subir de nivel no cuentan los objetos: un cinturón de fuerza no sube los máximos ni los PG
    constructor(pj, { conObjetos = true } = {}) {
        this.pj = pj;
        this.conObjetos = conObjetos;
        this.competencia = competencia(pj.level);
        this.#reune();
        this.caracteristicas = this.#calculaCaracteristicas();
    }

    datos() {
        const { pj } = this;
        const habilidades = this.#habilidades();
        const conjuros = this.#conjuros();
        const grimorio = this.#grimorio(conjuros);

        return {
            competencia: this.competencia,
            caracteristicas: this.caracteristicas,
            salvaciones: this.#salvaciones(),
            habilidades,
            percepcion_pasiva: 10 + habilidades.percepcion.bono,
            iniciativa: this.mod('DEX') + this.#suma('iniciativa') + this.#mediaCompetencia(),
            velocidad: this.#velocidad(),
            ca: this.#ca(),
            hp_max: this.hpMax(),
            dados_golpe: this.dadosDeGolpe(),
            ataques: this.#ataques(),
            conjuros,
            hechizos: this.#hechizos(conjuros),
            grimorio,
            recursos: this.#recursos(),
            competencias: this.#textos('competencia'),
            idiomas: this.#textos('idioma'),
            sentidos: this.#textos('sentido'),
            resistencias: this.#textos('resistencia'),
            carga: {
                actual: Math.round(suma(pj.items.map((o) => (o.weight ?? 0) * o.quantity)) * 100) / 100,
                maxima: this.valor('STR') * 15,
            },
            elecciones: this.elecciones,
        };
    }

    mod(siglas) {
        return this.caracteristicas[siglas].mod;
    }

    valor(siglas) {
        return this.caracteristicas[siglas].valor;
    }

    // pj.hp_max es lo que suman los dados y la Constitución; lo que dan los rasgos por nivel va aparte
    hpMax() {
        return Math.max(1, this.pj.hp_max + this.hpPorNivel() * this.pj.level);
    }

    hpPorNivel() {
        return this.#suma('pg_nivel');
    }

    dadosDeGolpe() {
        return this.pj.clases.map(({ clase, level }) => ({
            id: clase.id, clase: clase.name, dado: clase.hit_die, total: level,
            gastados: Math.min(this.pj.dados_golpe_gastados[clase.id] ?? 0, level),
        }));
    }

    // ---------- Reunir modificadores ----------

    #reune() {
        const { pj } = this;
        const grupos = [];

        // Las características y los PG de la raza y el trasfondo solo si no estaban ya sumados a mano
        const deOrigen = (lista) => (pj.suma_origen ? lista
            : lista.filter((m) => !['caracteristica', 'pg_nivel'].includes(m.tipo) && m.que !== 'caracteristica'));
        for (const [tipo, origen] of [['raza', pj.race], ['subraza', pj.subrace], ['trasfondo', pj.background]]) {
            if (origen) grupos.push([`${tipo}:${origen.id}`, origen.name, deOrigen(origen.modificadores ?? []), pj.level]);
        }
        pj.clases.forEach(({ clase, subclase, level }, i) => {
            grupos.push([`clase:${clase.id}`, clase.name, (clase.modificadores ?? []).filter((m) => (i === 0 ? !m.multiclase : !m.primera)), level]);
            if (subclase) grupos.push([`subclase:${subclase.id}`, subclase.name, subclase.modificadores ?? [], level]);
        });
        for (const r of pj.passives) grupos.push([`rasgo:${r.id}`, r.name, r.modificadores ?? [], pj.level]);
        for (const d of pj.feats) grupos.push([`dote:${d.id}`, d.name, d.modificadores ?? [], pj.level]);
        grupos.push(...(pj.de_poder ?? []));
        for (const o of pj.items) {
            if (this.conObjetos && o.is_equipped && (o.is_attuned || !o.datos?.sintonizacion)) {
                // Un objeto no deja nada por elegir
                grupos.push([`objeto:${o.id}`, o.name, (o.modificadores ?? []).filter((m) => m.tipo !== 'elige'), pj.level]);
            }
        }

        const pendientes = [];
        for (const [clave, nombre, lista, nivel] of grupos) {
            lista.forEach((m, i) => {
                if ((m.nivel ?? 1) > nivel) return;
                if (m.tipo === 'elige') pendientes.push([`${clave}:${m.clave ?? i}`, nombre, m, nivel]);
                else this.#anade(m, nombre, nivel);
            });
        }
        // La pericia depende de las habilidades que se tengan: va la última
        pendientes.sort((a, b) => (a[2].que === 'pericia') - (b[2].que === 'pericia'));
        for (const p of pendientes) this.#resuelveEleccion(...p);
    }

    #anade(m, origen, nivel) {
        this.mods.push({ ...m, valor: valorDe(m, nivel), origen });
    }

    #resuelveEleccion(clave, origen, m, nivel) {
        const { que } = m;
        const opciones = this.#opciones(m, clave);
        const cantidad = Math.min(m.cantidad ?? 1, opciones.length);
        const elegido = unicos(this.pj.elecciones[clave] ?? []).filter((id) => opciones.some((o) => o.id === id)).slice(0, cantidad);

        for (const id of elegido) {
            if (que === 'opcion') {
                for (const interno of m.opciones.find((o) => o.nombre === id).modificadores ?? []) this.#anade(interno, id, nivel);
            } else {
                this.#anade({ tipo: que, objetivo: id, valor: m.valor ?? 1, sube_maximo: m.sube_maximo }, origen, nivel);
            }
        }
        this.elecciones.push({
            clave, origen, titulo: m.titulo ?? 'Elección', que, cantidad, valor: que === 'caracteristica' ? m.valor ?? 1 : null,
            opciones, elegido, pendientes: cantidad - elegido.length,
        });
    }

    #opciones({ que, opciones: lista = [], distinta, de }, clave) {
        const conNombre = (ids, nombre) => ids.map((id) => ({ id, nombre: nombre(id) }));
        switch (que) {
            case 'opcion':
                return lista.map((o) => ({ id: o.nombre, nombre: o.nombre, descripcion: o.descripcion ?? '' }));
            case 'habilidad':
            case 'pericia': {
                const claves = lista.length ? lista : Object.keys(HABILIDADES);
                const mias = this.#de('habilidad').map((m) => m.objetivo);
                return conNombre(que === 'pericia' ? claves.filter((c) => mias.includes(c)) : claves, (id) => HABILIDADES[id][0]);
            }
            case 'caracteristica':
            case 'salvacion': {
                const ya = distinta ? this.pj.elecciones[clave.replace(/[^:]+$/, distinta)] ?? [] : [];
                return conNombre((lista.length ? lista : Object.keys(CARACTERISTICAS)).filter((c) => !ya.includes(c)), (id) => CARACTERISTICAS[id]);
            }
            case 'conjuro':
                return conNombre(conjurosDe(de).map((s) => s.name), (id) => id);
            case 'idioma': {
                // Los que ya da la raza no tiene sentido volver a elegirlos
                const nativos = [...(this.pj.race?.modificadores ?? []), ...(this.pj.subrace?.modificadores ?? [])]
                    .filter((m) => m.tipo === 'idioma').map((m) => m.objetivo);
                return conNombre(lista.length ? lista : IDIOMAS.filter((i) => !nativos.includes(i)), (id) => id);
            }
            default:
                return conNombre(lista, (id) => id);
        }
    }

    #de(tipo) {
        return this.mods.filter((m) => m.tipo === tipo);
    }

    #suma(tipo) {
        return suma(this.#de(tipo).map((m) => m.valor));
    }

    #textos(tipo) {
        return unicos(this.#de(tipo).map((m) => m.objetivo));
    }

    // ---------- Números ----------

    #calculaCaracteristicas() {
        return Object.fromEntries(this.pj.stats.map(({ id, siglas, value: base }) => {
            const suyos = this.#de('caracteristica').filter((m) => m.objetivo === siglas);
            const bonos = suma(suyos.map((m) => m.valor));
            const maximo = CARACTERISTICA_MAXIMA + suma(suyos.filter((m) => m.sube_maximo).map((m) => m.valor));
            const minimos = this.#de('caracteristica_minima').filter((m) => m.objetivo === siglas).map((m) => m.valor);
            // Los bonos no pasan de 20, pero no recortan un valor que ya fuera mayor
            const valor = Math.max(base, Math.min(maximo, base + bonos), ...minimos);
            return [siglas, { id, nombre: CARACTERISTICAS[siglas], base, valor, mod: modificador(valor) }];
        }));
    }

    #salvaciones() {
        const con = this.#de('salvacion').map((m) => m.objetivo);
        const extra = suma(this.#de('salvaciones').map((m) => (m.objetivo ? Math.max(1, this.mod(m.objetivo)) : m.valor)));
        return Object.fromEntries(Object.entries(CARACTERISTICAS).map(([siglas, nombre]) => {
            const competente = con.includes(siglas);
            return [siglas, { nombre, competente, bono: this.mod(siglas) + (competente ? this.competencia : 0) + extra }];
        }));
    }

    #mediaCompetencia() {
        return this.#de('media_competencia').length ? entre(this.competencia, 2) : 0;
    }

    #habilidades() {
        const con = this.#de('habilidad').map((m) => m.objetivo);
        const pericia = this.#de('pericia').map((m) => m.objetivo);
        const media = this.#mediaCompetencia();
        return Object.fromEntries(Object.entries(HABILIDADES).map(([id, [nombre, siglas]]) => {
            const grado = pericia.includes(id) ? 2 : con.includes(id) ? 1 : 0;
            return [id, { nombre, caracteristica: siglas, grado, bono: this.mod(siglas) + (grado ? grado * this.competencia : media) }];
        }));
    }

    #equipados(clave) {
        return this.pj.items.filter((o) => o.is_equipped && o.datos?.[clave]);
    }

    #armadura() {
        return this.#equipados('armadura').find((o) => o.datos.armadura !== 'escudo');
    }

    #velocidad() {
        const armadura = this.#armadura();
        const base = Math.max(0, ...this.#de('velocidad_base').map((m) => m.valor)) || 30;
        const vale = { sin_armadura: !armadura, sin_armadura_pesada: armadura?.datos.armadura !== 'pesada' };
        return Math.max(0, base + suma(this.#de('velocidad').filter((m) => vale[m.objetivo] ?? true).map((m) => m.valor)));
    }

    #ca() {
        const armadura = this.#armadura();
        const escudo = this.#equipados('armadura').find((o) => o.datos.armadura === 'escudo');
        const des = this.mod('DEX');
        const total = (partes) => suma(partes.map(([, valor]) => valor));
        let desglose = [];

        if (armadura) {
            const { armadura: tipo, ca, bono } = armadura.datos;
            desglose.push([armadura.name, ca]);
            if (tipo !== 'pesada') desglose.push(['Destreza', tipo === 'intermedia' ? Math.min(2, des) : des]);
            if (bono) desglose.push(['Mejora mágica', bono]);
        } else {
            const variantes = this.#de('ca_base').filter((m) => !(escudo && m.sin_escudo))
                .map((m) => [[m.origen, m.valor || 10], ...[m.objetivo, m.objetivo2].filter(Boolean).map((c) => [CARACTERISTICAS[c], this.mod(c)]), ...(m.sin_destreza ? [] : [['Destreza', des]])]);
            desglose = [...mejor([[['Sin armadura', 10], ['Destreza', des]], ...variantes], total)];
        }
        if (escudo) desglose.push([escudo.name, escudo.datos.ca + (escudo.datos.bono ?? 0)]);
        const vale = { con_armadura: Boolean(armadura), sin_armadura: !armadura && !escudo, con_armadura_pesada: armadura?.datos.armadura === 'pesada', sin_coraza: !armadura };
        for (const m of this.#de('ca')) {
            if (vale[m.objetivo] ?? true) desglose.push([m.origen, m.mitad_de ? Math.max(1, entre(this.mod(m.mitad_de), 2)) : m.valor]);
        }

        const calculada = total(desglose);
        const { ac_manual } = this.pj;
        return {
            total: ac_manual ?? calculada, calculada, manual: ac_manual !== null,
            desglose: desglose.map(([nombre, valor]) => ({ nombre, valor })),
            // Llevar una armadura sin competencia da desventaja y no deja lanzar conjuros
            sin_competencia: [armadura, escudo]
                .filter((o) => o && !this.#competenteCon(o.datos.armadura === 'escudo' ? 'Escudos' : `Armadura ${o.datos.armadura}`)).map((o) => o.name),
            desventaja_sigilo: Boolean(armadura?.datos.desventaja_sigilo),
        };
    }

    #competenteCon(...nombres) {
        const mias = this.#textos('competencia').map((c) => c.toLowerCase());
        return nombres.some((n) => mias.includes(n.toLowerCase()));
    }

    #ataques() {
        const [fuerza, destreza] = [this.mod('STR'), this.mod('DEX')];
        const enMano = this.#equipados('dano');
        // Todas las que lleva: cambiar de arma es gratis. Las equipadas van primero
        const armas = this.pj.items.filter((o) => o.datos?.dano).toSorted((a, b) => b.is_equipped - a.is_equipped);
        const ataques = armas.map((arma) => {
            const d = arma.datos;
            const propiedades = d.propiedades ?? [];
            const distancia = Boolean(d.distancia);
            const mod = propiedades.includes('Sutil') ? Math.max(fuerza, destreza) : distancia ? destreza : fuerza;
            const competente = this.#competenteCon(arma.name, d.base ?? arma.name, `Armas ${d.categoria ?? 'sencillas'}`);
            const vale = {
                cuerpo: !distancia, distancia,
                una_mano: !distancia && !propiedades.includes('A dos manos') && enMano.every((o) => o.id === arma.id),
            };
            const extra = (tipo) => suma(this.#de(tipo).filter((m) => vale[m.objetivo] ?? true).map((m) => m.valor));
            const bono = d.bono ?? 0;
            return {
                nombre: arma.name,
                ataque: mod + bono + (competente ? this.competencia : 0) + extra('ataque'),
                dano: d.dano, dano_versatil: d.versatil ?? null, dano_bono: mod + bono + extra('dano'),
                tipo: d.tipo_dano ?? '', alcance: d.alcance ?? null, propiedades, competente, equipada: arma.is_equipped,
            };
        });

        // Con artes marciales el golpe usa un dado y puede ir con Destreza
        const golpes = this.#de('desarmado');
        const dado = Math.max(0, ...golpes.map((m) => m.valor));
        const mod = Math.max(fuerza, ...golpes.map((m) => (m.caracteristica ? this.mod(m.caracteristica) : destreza)));
        return [...ataques, {
            nombre: 'Golpe sin armas', ataque: mod + this.competencia, dano: dado ? `1d${dado}` : '1', dano_versatil: null, dano_bono: mod,
            tipo: 'contundente', alcance: null, propiedades: [], competente: true, equipada: true,
        }];
    }

    #conjuros() {
        return this.pj.clases.filter(({ clase }) => clase.reglas.caster).map(({ clase, subclase, level }) => {
            const { caster, spell_mode: modo, cantrips, spells, ability } = clase.reglas;
            const siglas = siglasDe(ability ?? clase.spellcasting_ability ?? 'INT');
            const prepara = modo !== 'known';
            const bono = this.competencia + this.mod(siglas) + this.#suma('conjuros');
            return {
                clase_id: clase.id, subclase_id: subclase?.id ?? null, clase: clase.name, caracteristica: siglas,
                cd: 8 + bono, ataque: bono, modo, prepara, nivel_maximo: nivelMaximoDeConjuro(caster, level),
                // Lo que lleva de cada cosa lo cuenta #grimorio. Un máximo null es "sin límite"
                preparados: 0, max_preparados: prepara ? preparados(caster, level, this.mod(siglas)) : null,
                conocidos: 0, max_conocidos: prepara || !spells ? null : escalon(spells, level),
                trucos: 0, max_trucos: cantrips ? escalon(cantrips, level) : null,
            };
        });
    }

    /**
     * Con qué clase va cada conjuro y si se puede lanzar ya. Cada clase tiene su propio límite, así que aquí se cuentan.
     * tipo: truco, conocido, preparable, siempre (los da la subclase y no cuentan) o aparte (de un rasgo, una dote o un
     * objeto: no está en la lista de ninguna de sus clases y tampoco cuenta).
     */
    #grimorio(lanzadores) {
        const candidatas = (s) => {
            const suyas = lanzadores.filter((l) => esDeSuLista(s, l));
            // Cada clase prepara conjuros de los niveles que alcanza ella sola
            const alcanzan = suyas.filter((l) => s.level <= l.nivel_maximo);
            return alcanzan.length ? alcanzan : suyas;
        };
        // La clase a la que más sitio le queda para esto
        const conSitio = (lista, que) => mejor(lista, (l) => (l[`max_${que}`] ?? Number.MAX_SAFE_INTEGER) - l[que]);

        // Los que solo pueden ir con una clase se colocan antes; el resto, donde quede sitio
        return this.pj.spells.map((s) => [s, candidatas(s)]).toSorted((a, b) => a[1].length - b[1].length || a[0].id - b[0].id).map(([s, suyas]) => {
            const con = (l, tipo, listo = true) => ({ id: s.id, clase_id: l?.clase_id ?? null, tipo, listo });
            // Los que da un origen, una dote... no gastan sitio de ninguna clase
            if (s.dado || !suyas.length) return con(null, s.level === 0 ? 'truco' : 'aparte');
            if (s.level === 0) {
                const l = conSitio(suyas, 'trucos');
                l.trucos++;
                return con(l, 'truco');
            }
            // Los de dominio o de juramento. En las demás clases los de la subclase solo amplían la lista
            const siempre = suyas.find((l) => l.modo === 'prepared' && s.subclases.includes(l.subclase_id));
            if (siempre) return con(siempre, 'siempre');

            const preparan = suyas.filter((l) => l.prepara);
            const conoce = conSitio(suyas.filter((l) => !l.prepara), 'conocidos');
            const lleno = conoce && conoce.max_conocidos !== null && conoce.conocidos >= conoce.max_conocidos;
            if (conoce && (!preparan.length || !lleno)) {
                conoce.conocidos++;
                return con(conoce, 'conocido');
            }
            const l = conSitio(preparan, 'preparados');
            l.preparados += s.is_prepared ? 1 : 0;
            return con(l, 'preparable', s.is_prepared);
        });
    }

    // Lo que se tira con cada conjuro que tenga ataque, salvación o dados, con los números de la clase con la que lo lanza
    #hechizos(lanzadores) {
        const niveles = Object.keys(espaciosDe(this.pj)).map(Number);
        for (const { clase, level } of this.pj.clases) {
            if (clase.reglas.caster === 'pact') niveles.push(pacto(level).nivel);
        }
        const disponibles = unicos(niveles).sort((a, b) => a - b);

        return this.pj.spells.filter((s) => s.datos && Object.values(s.datos).some(Boolean)).map((s) => {
            const { datos } = s;
            const lanza = this.#lanzadorDe(s, lanzadores);
            const conEspacios = s.level ? disponibles.filter((e) => e >= s.level) : [];
            return {
                id: s.id, clase: lanza.clase, caracteristica: lanza.caracteristica,
                ataque: datos.ataque ?? null, bono: datos.ataque ? lanza.ataque : null,
                salvacion: datos.salvacion ? CARACTERISTICAS[datos.salvacion] : null, cd: datos.salvacion ? lanza.cd : null,
                mitad: Boolean(datos.mitad), tipo_dano: datos.tipo_dano ?? null, tipo_dano2: datos.tipo_dano2 ?? null,
                opciones: opcionesDeTirada(datos, s.level, conEspacios.length ? conEspacios : [s.level], this.pj.level, this.mod(lanza.caracteristica)),
            };
        });
    }

    // La clase que lo tiene en su lista; si son varias o ninguna, la de mejor bono
    #lanzadorDe(s, lanzadores) {
        if (s.dado) return this.#sinClase(s.caracteristica);
        const propios = lanzadores.filter((l) => esDeSuLista(s, l));
        const lanza = mejor(propios.length ? propios : lanzadores, (l) => l.ataque);
        if (lanza) return lanza;

        return this.#sinClase();
    }

    // Sin clase lanzadora (lo da un rasgo o un objeto): su mejor característica mental
    #sinClase(fija) {
        const caracteristica = fija ?? mejor(['INT', 'WIS', 'CHA'], (c) => this.mod(c));
        const ataque = this.competencia + this.mod(caracteristica) + this.#suma('conjuros');
        return { clase: null, caracteristica, cd: 8 + ataque, ataque };
    }

    #recursos() {
        const gastados = (nombre, total) => Math.min(this.pj.recursos_gastados[nombre] ?? 0, total);
        const recursos = new Map();
        for (const { clase, level } of this.pj.clases) {
            if (clase.reglas.caster !== 'pact') continue;
            const { total, nivel } = pacto(level);
            recursos.set(PACTO, { nombre: PACTO, total, gastados: gastados(PACTO, total), recupera: 'corto', nivel_conjuro: nivel });
        }
        for (const m of this.#de('recurso')) {
            const total = Math.max(1, m.valor + (m.caracteristica ? this.mod(m.caracteristica) : 0));
            recursos.set(m.objetivo, { nombre: m.objetivo, total, gastados: gastados(m.objetivo, total), recupera: m.recupera ?? 'largo' });
        }
        for (const m of this.#de('recurso_extra')) {
            const r = recursos.get(m.objetivo);
            if (r) Object.assign(r, { total: r.total + m.valor, gastados: gastados(m.objetivo, r.total + m.valor) });
        }
        for (const s of this.pj.spells) {
            if (s.recupera) recursos.set(`Gratis: ${s.name}`, { nombre: `Gratis: ${s.name}`, total: 1, gastados: gastados(`Gratis: ${s.name}`, 1), recupera: s.recupera });
        }
        return [...recursos.values()];
    }
}

const esDeSuLista = (s, l) => s.clases.includes(l.clase_id) || s.subclases.includes(l.subclase_id);
