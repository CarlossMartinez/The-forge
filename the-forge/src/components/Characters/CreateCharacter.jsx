import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api';
import { useAuth } from '../../context/AuthContext';
import { terminosDe } from '../../terminos';
import { botonCls, botonPrincipalCls, cajaCls, conSigno, inputCls, primerError, tiraFormula } from '../../utiles';
import { Aviso, BarraAcciones, Campo, Cupo, Dato, Desplegable, Opcion, Pagina, Seccion } from '../ui';
import BuscadorObjetos from './BuscadorObjetos';
import Caracteristicas from './Caracteristicas';
import DetallesForm from './DetallesForm';
import Elecciones from './Elecciones';
import ListaConjuros from './ListaConjuros';

const pasosDe = (T) => [
    ['clase', 'Clase'], ['raza', T.raza], ['trasfondo', 'Trasfondo'], ['caracteristicas', 'Características'],
    ['conjuros', 'Conjuros'], ['equipo', 'Equipo'], ['detalles', 'Detalles'], ['resumen', 'Resumen'],
];
const REGLAS_BASICAS = 'SRD_5E';

const VACIO = {
    manuales: null, clase: null, subclase: null, raza: null, subraza: null, trasfondo: null, elecciones: {},
    caracteristicas: { metodo: 'estandar', tiradas: [], valores: { STR: null, DEX: null, CON: null, INT: null, WIS: null, CHA: null } },
    conjuros: [], preparados: null, equipo: { modo: 'clase', grupos: {}, oro: null, comprado: {} },
    name: '', alignment: 'Neutral', image: '', description: '', detalles: {},
};

// El borrador sobrevive a recargar la página o a salir sin terminar
function leeBorrador(clave) {
    try {
        return { ...VACIO, ...JSON.parse(localStorage.getItem(clave)) };
    } catch {
        return VACIO;
    }
}

export default function CreateCharacter({ apartado = 'dnd' }) {
    const T = terminosDe(apartado);
    const { user } = useAuth();
    const navigate = useNavigate();
    const claveBorrador = `borrador-personaje-${user.id}${apartado === 'dnd' ? '' : `-${apartado}`}`;
    const [pj, setPj] = useState(() => leeBorrador(claveBorrador));
    const [paso, setPaso] = useState(0);
    const [datos, setDatos] = useState(null);
    const [previa, setPrevia] = useState({ clave: null, ficha: null });
    const [hechizos, setHechizos] = useState({ clave: null, opciones: null });
    const [error, setError] = useState('');
    const [guardando, setGuardando] = useState(false);
    const [verPasos, setVerPasos] = useState(false);
    const [confirmaVaciar, setConfirmaVaciar] = useState(false);
    const terminado = useRef(false);

    const cambia = (campos) => setPj((antes) => ({ ...antes, ...campos }));

    useEffect(() => {
        api.get('/creacion', { params: { apartado } }).then((r) => setDatos(r.data)).catch((e) => setError(primerError(e)));
    }, [apartado]);

    useEffect(() => {
        if (!terminado.current) localStorage.setItem(claveBorrador, JSON.stringify(pj));
    }, [pj, claveBorrador]);

    const manuales = useMemo(() => {
        if (!datos) return [];
        const todos = datos.manuales.map((m) => m.manual_code);
        if (todos.length === 1) return todos;
        // De entrada, las reglas básicas; quien tenga otros manuales los marca
        return (pj.manuales ?? (todos.includes(REGLAS_BASICAS) ? [REGLAS_BASICAS] : todos)).filter((c) => todos.includes(c));
    }, [datos, pj.manuales]);

    // Lo elegido, si sigue existiendo y su manual está marcado
    const deManuales = (lista) => (lista ?? []).filter((e) => manuales.includes(e.manual_code));
    const clase = deManuales(datos?.clases).find((c) => c.id === pj.clase);
    const subclases = clase && clase.subclass_level <= 1 ? deManuales(clase.subclases) : [];
    const subclase = subclases.find((s) => s.id === pj.subclase);
    const raza = deManuales(datos?.razas).find((r) => r.id === pj.raza);
    const subrazas = deManuales(raza?.subrazas);
    const subraza = subrazas.find((s) => s.id === pj.subraza);
    const trasfondo = deManuales(datos?.trasfondos).find((t) => t.id === pj.trasfondo);

    const equipo = clase ? equipoElegido(datos.objetos, clase, raza, trasfondo, pj.equipo, previa.ficha?.competencias) : { lista: [], pendiente: false, oro: 0 };

    const cuerpo = clase && {
        clase_id: clase.id, subclass_id: subclase?.id ?? null, race_id: raza?.id ?? null, subrace_id: subraza?.id ?? null,
        background_id: trasfondo?.id ?? null, suma_origen: true, elecciones: pj.elecciones,
        stats: datos.caracteristicas.map((c) => ({ id: c.id, value: pj.caracteristicas.valores[c.siglas] ?? 10 })),
        equipo: equipo.lista,
    };
    const claveCuerpo = cuerpo ? JSON.stringify(cuerpo) : null;

    // Las cuentas y las elecciones las hace el servidor con lo que haya hasta ahora
    useEffect(() => {
        if (!claveCuerpo) return undefined;
        let vigente = true;
        const espera = setTimeout(() => {
            api.post('/creacion/ficha', JSON.parse(claveCuerpo))
                .then((r) => { if (vigente) { setPrevia({ clave: claveCuerpo, ficha: r.data.ficha }); setError(''); } })
                .catch((e) => { if (vigente) setError(primerError(e)); });
        }, 150);
        return () => { vigente = false; clearTimeout(espera); };
    }, [claveCuerpo]);

    const claveHechizos = clase ? `${clase.id}-${subclase?.id ?? ''}` : null;
    useEffect(() => {
        if (!claveHechizos) return undefined;
        let vigente = true;
        const [clase_id, subclass_id] = claveHechizos.split('-');
        api.get('/creacion/clase', { params: { clase_id, subclass_id: subclass_id || undefined } })
            .then((r) => { if (vigente) setHechizos({ clave: claveHechizos, opciones: r.data.hechizos }); })
            .catch((e) => { if (vigente) setError(primerError(e)); });
        return () => { vigente = false; };
    }, [claveHechizos]);

    if (!datos) return <Pagina ancho="max-w-3xl">{error ? <Aviso tono="error">{error}</Aviso> : <p className="text-tenue text-sm text-center py-24">Cargando el creador…</p>}</Pagina>;

    const ficha = clase ? previa.ficha : null;
    const alDia = previa.clave === claveCuerpo;
    const magia = hechizos.clave === claveHechizos ? hechizos.opciones : null;
    // Lo marcado se ve al momento, sin esperar a que el servidor devuelva los números
    const elecciones = (ficha?.elecciones ?? []).map((e) => {
        const elegido = (pj.elecciones[e.clave] ?? []).filter((id) => e.opciones.some((o) => o.id === id)).slice(0, e.cantidad);
        return { ...e, elegido, pendientes: e.cantidad - elegido.length };
    });
    const eleccionesDe = (...claves) => elecciones.filter((e) => claves.some((c) => c && e.clave.startsWith(`${c}:`)));
    const eleccionesDelPaso = {
        clase: eleccionesDe(clase && `clase:${clase.id}`, subclase && `subclase:${subclase.id}`),
        raza: eleccionesDe(raza && `raza:${raza.id}`, subraza && `subraza:${subraza.id}`),
        trasfondo: eleccionesDe(trasfondo && `trasfondo:${trasfondo.id}`),
    };
    // Las que vienen de un rasgo se deciden junto a la clase
    const colocadas = Object.values(eleccionesDelPaso).flat();
    eleccionesDelPaso.clase = [...eleccionesDelPaso.clase, ...elecciones.filter((e) => !colocadas.includes(e))];

    const conjuros = (magia?.opciones ?? []).filter((h) => pj.conjuros.includes(h.id));
    const cuenta = { trucos: conjuros.filter((h) => h.level === 0).length, conjuros: conjuros.filter((h) => h.level > 0).length };
    // Quien prepara de toda su lista elige aquí los que lleva preparados; quien tiene libro aprende unos y prepara parte
    const maxPreparados = ficha?.conjuros[0]?.max_preparados ?? null;
    const maximos = { trucos: magia?.trucos ?? null, conjuros: magia?.modo === 'prepared' ? maxPreparados : magia?.conjuros ?? null };
    const deNivel1 = conjuros.filter((h) => h.level > 0);
    const preparados = magia?.modo === 'spellbook'
        ? (pj.preparados ?? deNivel1.map((h) => h.id)).filter((id) => deNivel1.some((h) => h.id === id)).slice(0, maxPreparados ?? undefined)
        : deNivel1.map((h) => h.id);
    const sobran = maximos.conjuros === null ? 0 : Math.max(0, cuenta.conjuros - maximos.conjuros);
    const sinPoner = datos.caracteristicas.filter((c) => pj.caracteristicas.valores[c.siglas] == null).length;
    const sinElegir = (id) => (eleccionesDelPaso[id] ?? []).reduce((t, e) => t + e.pendientes, 0);

    // Qué falta en cada paso. Solo la clase, el nombre y las características impiden crearlo
    const falta = {
        clase: !clase ? 'Elige una clase.' : subclases.length && !subclase ? 'Elige una subclase.' : sinElegir('clase') ? `Te quedan ${sinElegir('clase')} elecciones.` : '',
        raza: !raza ? T.eligeRaza : subrazas.length && !subraza ? T.eligeSubraza : sinElegir('raza') ? `Te quedan ${sinElegir('raza')} elecciones.` : '',
        trasfondo: !trasfondo ? 'Elige un trasfondo.' : sinElegir('trasfondo') ? `Te quedan ${sinElegir('trasfondo')} elecciones.` : '',
        caracteristicas: sinPoner ? `Faltan ${sinPoner} características.` : '',
        conjuros: sobran ? `Quita ${sobran} de nivel 1: solo puedes llevar ${maximos.conjuros}.` : magia && ((maximos.trucos ?? 0) > cuenta.trucos || (maximos.conjuros ?? 0) > cuenta.conjuros) ? 'Puedes elegir más conjuros.' : '',
        equipo: equipo.pendiente ? 'Falta elegir parte del equipo.' : '',
        detalles: pj.name.trim() ? '' : 'Ponle un nombre.',
    };
    const impide = (!clase && falta.clase) || falta.caracteristicas || falta.detalles || (sobran > 0 && falta.conjuros);
    const pasos = pasosDe(T).filter(([id]) => id !== 'conjuros' || magia);
    const actual = pasos[Math.min(paso, pasos.length - 1)][0];

    function ve(n) {
        setPaso(n);
        setVerPasos(false);
        setError('');
        window.scrollTo(0, 0);
    }

    const elige = (clave, elegido) => cambia({ elecciones: { ...pj.elecciones, [clave]: elegido } });

    function alternaConjuro(id) {
        cambia({ conjuros: pj.conjuros.includes(id) ? pj.conjuros.filter((c) => c !== id) : [...pj.conjuros, id] });
    }

    async function crea() {
        setGuardando(true);
        setError('');
        const claves = elecciones.map((e) => e.clave);
        try {
            const res = await api.post('/characters', {
                ...cuerpo,
                elecciones: Object.fromEntries(Object.entries(pj.elecciones).filter(([clave]) => claves.includes(clave))),
                name: pj.name.trim(), alignment: pj.alignment, image: pj.image || null, description: pj.description || null,
                detalles: pj.detalles, monedas: { po: Math.floor(equipo.oro), pp: Math.floor((equipo.oro * 10) % 10), pc: Math.round((equipo.oro * 100) % 10) },
                manual_codes: manuales, manual_code: clase.manual_code,
                conjuros: conjuros.map((h) => ({ id: h.id, preparado: h.level === 0 || preparados.includes(h.id) })),
            });
            terminado.current = true;
            localStorage.removeItem(claveBorrador);
            navigate(`/Personaje/${res.data.id}`, { replace: true });
        } catch (e) {
            setError(primerError(e));
            setGuardando(false);
        }
    }

    function empiezaDeNuevo() {
        setPj(VACIO);
        setConfirmaVaciar(false);
        ve(0);
    }

    return (
        <Pagina ancho="max-w-3xl" barra>
            <header className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-xs text-tenue">Paso {paso + 1} de {pasos.length}</p>
                    <h1 className="text-2xl font-bold text-titulo">{pj.name.trim() || T.nuevo}</h1>
                </div>
                <button type="button" aria-expanded={confirmaVaciar} onClick={() => setConfirmaVaciar(!confirmaVaciar)} className="shrink-0 text-xs text-tenue hover:text-texto md:mt-1 max-md:min-h-11 max-md:text-sm">Empezar de cero</button>
            </header>

            {confirmaVaciar && (
                <Aviso>
                    <p>Se borra todo lo que has elegido para este personaje.</p>
                    <div className="flex gap-1.5 mt-2">
                        <button type="button" onClick={empiezaDeNuevo} className={`${botonCls} !border-peligro-borde text-peligro`}>Borrar y empezar</button>
                        <button type="button" onClick={() => setConfirmaVaciar(false)} className={botonCls}>Seguir con este</button>
                    </div>
                </Aviso>
            )}

            <div aria-hidden="true" className="md:hidden flex gap-1 !mt-3">
                {pasos.map(([id], i) => <span key={id} className={`h-1 flex-1 rounded ${actual === id ? 'bg-acento-solido' : i < paso && !falta[id] ? 'bg-exito-solido' : 'bg-realce'}`} />)}
            </div>

            {/* En el móvil la lista se abre desde la barra de abajo */}
            {verPasos && <button type="button" aria-label="Cerrar la lista de pasos" onClick={() => setVerPasos(false)} className="md:hidden fixed inset-0 z-10 bg-black/60 !m-0" />}
            <nav id="pasos" aria-label="Pasos" className={`flex flex-wrap gap-1.5 max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(3.75rem+env(safe-area-inset-bottom))] max-md:z-10 max-md:grid max-md:grid-cols-2 max-md:p-4 max-md:bg-fondo max-md:border-t max-md:border-borde ${verPasos ? '' : 'max-md:hidden'}`}>
                {pasos.map(([id, nombre], i) => (
                    <button key={id} type="button" onClick={() => ve(i)} aria-current={actual === id ? 'step' : undefined}
                        className={`px-2.5 py-1.5 max-md:min-h-12 max-md:text-left max-md:text-sm rounded border text-xs transition-colors ${actual === id ? 'border-acento-borde text-acento bg-acento-fondo' : 'border-borde text-suave hover:border-borde-fuerte'}`}>
                        {id !== 'resumen' && <span aria-hidden="true" className={falta[id] ? 'text-tenue' : 'text-exito'}>{falta[id] ? '○ ' : '✓ '}</span>}
                        {nombre}
                    </button>
                ))}
            </nav>

            {ficha && <Resumen ficha={ficha} alDia={alDia} />}

            {actual === 'clase' && (
                <>
                    {datos.manuales.length > 1 && (
                        <Desplegable titulo="Manuales" detalle={`${manuales.length} de ${datos.manuales.length}`}>
                            <div className="grid gap-1.5 min-[480px]:grid-cols-2 pt-1">
                                {datos.manuales.map((m) => (
                                    <Opcion key={m.manual_code} tipo="checkbox" titulo={m.name} marcada={manuales.includes(m.manual_code)}
                                        onChange={() => cambia({ manuales: manuales.includes(m.manual_code) ? manuales.filter((c) => c !== m.manual_code) : [...manuales, m.manual_code] })} />
                                ))}
                            </div>
                        </Desplegable>
                    )}
                    <Galeria titulo="Clase" lista={deManuales(datos.clases)} elegido={clase} detalle={(c) => `d${c.hit_die}${c.lanzador ? ' · conjuros' : ''}`}
                        onElige={(id) => cambia({ clase: id, subclase: null, conjuros: [], preparados: null, equipo: VACIO.equipo })} />
                    {subclases.length > 0 && <Galeria titulo="Subclase" lista={subclases} elegido={subclase} onElige={(id) => cambia({ subclase: id })} />}
                    {clase && subclases.length === 0 && clase.subclass_level > 1 && <p className="text-xs text-tenue">La subclase se elige en el nivel {clase.subclass_level}, al subir de nivel.</p>}
                </>
            )}

            {actual === 'raza' && (
                <>
                    <Galeria titulo={T.raza} lista={deManuales(datos.razas)} elegido={raza} onElige={(id) => {
                        const nuevas = deManuales(datos.razas.find((r) => r.id === id).subrazas);
                        cambia({ raza: id, subraza: nuevas.length === 1 ? nuevas[0].id : null });
                    }} />
                    {subrazas.length > 0 && <Galeria titulo={T.subraza} lista={subrazas} elegido={subraza} onElige={(id) => cambia({ subraza: id })} />}
                </>
            )}

            {actual === 'trasfondo' && <Galeria titulo="Trasfondo" lista={deManuales(datos.trasfondos)} elegido={trasfondo} onElige={(id) => cambia({ trasfondo: id })} />}

            {eleccionesDelPaso[actual]?.length > 0 && (
                <Seccion titulo="Elecciones"><div className="space-y-5"><Elecciones lista={eleccionesDelPaso[actual]} onElige={elige} /></div></Seccion>
            )}
            {['raza', 'trasfondo'].includes(actual) && !clase && <Aviso>Elige antes una clase para ver aquí las elecciones y los números.</Aviso>}

            {actual === 'caracteristicas' && (
                <Seccion titulo="Características">
                    <Caracteristicas lista={datos.caracteristicas} valor={pj.caracteristicas} final={ficha?.caracteristicas} onCambia={(caracteristicas) => cambia({ caracteristicas })} />
                </Seccion>
            )}

            {actual === 'conjuros' && <Conjuros magia={magia} maximos={maximos} elegidos={pj.conjuros} aprendidos={deNivel1} preparados={preparados} maxPreparados={maxPreparados} onAlterna={alternaConjuro} onPrepara={(lista) => cambia({ preparados: lista })} />}

            {actual === 'equipo' && (!clase ? <Aviso>El equipo depende de la clase. Elígela primero.</Aviso>
                : <Equipo T={T} objetos={deManuales(datos.objetos)} clase={clase} raza={raza} trasfondo={trasfondo} valor={pj.equipo} equipo={equipo} onCambia={(campos) => cambia({ equipo: { ...pj.equipo, ...campos } })} />)}

            {actual === 'detalles' && <DetallesForm datos={pj} apartado={apartado} onCambia={cambia} />}

            {actual === 'resumen' && (
                <Seccion titulo="Resumen">
                    <div className={`${cajaCls} p-3 text-sm space-y-1`}>
                        <Linea nombre="Clase" valor={[clase?.name, subclase?.name].filter(Boolean).join(', ')} />
                        <Linea nombre={T.raza} valor={[raza?.name, subraza?.name].filter(Boolean).join(', ')} />
                        <Linea nombre="Trasfondo" valor={trasfondo?.name} />
                        <Linea nombre="Habilidades" valor={ficha && Object.values(ficha.habilidades).filter((h) => h.grado).map((h) => h.nombre).join(', ')} />
                        <Linea nombre="Idiomas" valor={ficha?.idiomas.join(', ')} />
                        {magia && <Linea nombre="Conjuros" valor={[...conjuros, ...magia.siempre].map((h) => h.name).join(', ')} />}
                        <Linea nombre="Equipo" valor={equipo.lista.map((o) => `${o.nombre}${o.cantidad > 1 ? ` ×${o.cantidad}` : ''}`).join(', ')} />
                        <Linea nombre="Dinero" valor={`${Math.round(equipo.oro * 100) / 100} ${T.moneda}`} />
                    </div>
                    {pasos.some(([id]) => falta[id]) && (
                        <Aviso>
                            <p>Queda algo por elegir. Lo que falte de elecciones, conjuros o equipo lo puedes completar después en la ficha.</p>
                            <ul className="mt-1 list-disc pl-4">
                                {pasos.map(([id, nombre], i) => falta[id] && <li key={id}><button type="button" className="underline" onClick={() => ve(i)}>{nombre}</button>: {falta[id]}</li>)}
                            </ul>
                        </Aviso>
                    )}
                    <p className="text-xs text-tenue">El personaje se crea en el nivel 1. Si empezáis más arriba, súbelo nivel a nivel desde su ficha.</p>
                </Seccion>
            )}

            {error && <Aviso tono="error">{error}</Aviso>}
            <BarraAcciones>
                <button type="button" disabled={paso === 0} onClick={() => ve(paso - 1)} className={botonCls}>Anterior</button>
                <button type="button" aria-expanded={verPasos} aria-controls="pasos" onClick={() => setVerPasos(!verPasos)} className="md:hidden min-h-11 min-w-0 flex-1 text-center leading-tight">
                    <span className="block text-sm text-texto truncate">{pasos[Math.min(paso, pasos.length - 1)][1]} <span aria-hidden="true" className="text-tenue">{verPasos ? '▾' : '▴'}</span></span>
                    <span className="block text-[11px] text-tenue">Ver los pasos</span>
                </button>
                {actual === 'resumen'
                    ? <button type="button" disabled={Boolean(impide) || guardando || !alDia} onClick={crea} className={botonPrincipalCls}>{guardando ? 'Creando…' : <>Crear<span className="max-md:hidden">&nbsp;personaje</span></>}</button>
                    : <button type="button" onClick={() => ve(paso + 1)} className={botonPrincipalCls}>Siguiente</button>}
            </BarraAcciones>
        </Pagina>
    );
}

/**
 * Pasa lo elegido a objetos con cantidad y deja puestos la armadura, el escudo y la primera arma.
 */
function equipoElegido(objetos, clase, raza, trasfondo, { modo, grupos, oro, comprado }, competencias = []) {
    const cantidades = new Map();
    const suma = (objeto, n) => objeto && cantidades.set(objeto, (cantidades.get(objeto) ?? 0) + n);
    const busca = (nombre, manual) => objetos.find((o) => o.name === nombre && o.manual_code === manual) ?? objetos.find((o) => o.name === nombre);
    let dinero = 0;
    let pendiente = false;

    if (modo === 'clase') {
        clase.equipo.forEach((alternativas, i) => {
            const eleccion = alternativas[alternativas.length === 1 ? 0 : grupos[i]];
            if (!eleccion) pendiente = true;
            Object.entries(eleccion ?? {}).forEach(([nombre, n]) => suma(busca(nombre, clase.manual_code), n));
        });
        for (const o of [raza, trasfondo].filter((e) => e?.datos)) {
            Object.entries(o.datos.equipo ?? {}).forEach(([nombre, n]) => suma(busca(nombre, o.manual_code), n));
            dinero += o.datos.oro ?? 0;
        }
    } else {
        dinero = oro ?? 0;
        pendiente = oro === null;
        Object.entries(comprado).forEach(([id, n]) => {
            const objeto = objetos.find((o) => o.id === Number(id));
            suma(objeto, n);
            dinero -= (objeto?.value ?? 0) * n;
        });
    }

    const lista = [...cantidades].map(([o, cantidad]) => ({ id: o.id, nombre: o.name, cantidad, datos: o.datos }));
    // La que da el origen, solo si sabe llevarla
    const sabeLlevarla = (o) => !raza?.datos?.equipo?.[o.nombre] || competencias.includes(`Armadura ${o.datos.armadura}`);
    const armadura = lista.find((o) => o.datos?.armadura && o.datos.armadura !== 'escudo' && sabeLlevarla(o));
    const arma = lista.find((o) => o.datos?.dano);
    const escudo = !arma?.datos.propiedades?.includes('A dos manos') && lista.find((o) => o.datos?.armadura === 'escudo');

    return {
        lista: lista.map((o) => ({ id: o.id, nombre: o.nombre, cantidad: o.cantidad, equipado: [armadura?.id, arma?.id, escudo?.id].includes(o.id) })),
        oro: Math.max(0, Math.round(dinero * 100) / 100), pendiente,
    };
}

function Resumen({ ficha, alDia }) {
    return (
        <div className={`grid grid-cols-6 gap-1.5 max-md:gap-1 transition-opacity ${alDia ? '' : 'opacity-60'}`} aria-live="polite">
            <Dato nombre="PG" valor={ficha.hp_max} />
            <Dato nombre="CA" valor={ficha.ca.total} />
            <Dato nombre="Iniciativa" corto="Inic." valor={conSigno(ficha.iniciativa)} />
            <Dato nombre="Velocidad" corto="Vel." valor={ficha.velocidad} />
            <Dato nombre="Percepción" corto="Perc." valor={ficha.percepcion_pasiva} />
            {ficha.conjuros[0] ? <Dato nombre="CD conjuros" corto="CD" valor={ficha.conjuros[0].cd} /> : <Dato nombre="Competencia" corto="Comp." valor={conSigno(ficha.competencia)} />}
        </div>
    );
}

// Lista de opciones con la descripción y los rasgos de la elegida
function Galeria({ titulo, lista, elegido, detalle, onElige }) {
    return (
        <Seccion titulo={titulo}>
            {lista.length === 0 && <p className="text-sm text-suave">Los manuales marcados no traen nada aquí. Puedes marcar otros en el paso Clase.</p>}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {lista.map((o) => (
                    <Opcion key={o.id} tipo="radio" name={titulo} marcada={elegido?.id === o.id} titulo={o.name} detalle={detalle?.(o)} onChange={() => onElige(o.id)} />
                ))}
            </div>
            {elegido && (
                <div className="space-y-1.5 pt-1">
                    <p className="text-sm text-suave leading-relaxed">{elegido.description}</p>
                    {(elegido.rasgos ?? []).map((r) => <Desplegable key={r.id} titulo={r.name}>{r.description}</Desplegable>)}
                </div>
            )}
        </Seccion>
    );
}

function Conjuros({ magia, maximos, elegidos, aprendidos, preparados, maxPreparados, onAlterna, onPrepara }) {
    const explica = {
        prepared: `Conoces toda la lista de tu clase. Elige los ${maxPreparados ?? ''} que llevas preparados hoy: podrás cambiarlos en la ficha después de cada descanso largo.`,
        spellbook: `Elige los conjuros de tu libro y, abajo, los ${maxPreparados ?? ''} que llevas preparados hoy.`,
        known: 'Los conjuros que elijas están siempre listos: no hace falta prepararlos. Al subir de nivel aprenderás más y podrás cambiar uno.',
    }[magia.modo];

    return (
        <Seccion titulo="Conjuros">
            <p className="text-sm text-suave">{explica}</p>
            {magia.siempre.length > 0 && <Aviso>Tu subclase te da siempre preparados {magia.siempre.map((h) => h.name).join(' y ')}. No cuentan para el límite.</Aviso>}
            <ListaConjuros opciones={magia.opciones} elegidos={elegidos} limites={maximos} nombre={{ prepared: 'Preparados', spellbook: 'En el libro', known: 'Conocidos' }[magia.modo]} onAlterna={onAlterna} />
            {magia.modo === 'spellbook' && aprendidos.length > 0 && (
                <div className="space-y-1.5 pt-3">
                    <Cupo nombre="Preparados de tu libro" lleva={preparados.length} maximo={maxPreparados} />
                    {aprendidos.map((h) => {
                        const marcada = preparados.includes(h.id);
                        return <Opcion key={h.id} tipo="checkbox" marcada={marcada} disabled={!marcada && maxPreparados !== null && preparados.length >= maxPreparados} titulo={h.name}
                            onChange={() => onPrepara(marcada ? preparados.filter((id) => id !== h.id) : [...preparados, h.id])} />;
                    })}
                </div>
            )}
        </Seccion>
    );
}

function Equipo({ T, objetos, clase, raza, trasfondo, valor, equipo, onCambia }) {
    const enTienda = objetos.filter((o) => o.rarity === 'Common' && o.value != null);
    const describe = (alternativa) => Object.entries(alternativa).map(([nombre, n]) => (n > 1 ? `${nombre} ×${n}` : nombre)).join(' + ');
    const pon = (objeto, n) => {
        const comprado = { ...valor.comprado, [objeto.id]: (valor.comprado[objeto.id] ?? 0) + n };
        if (comprado[objeto.id] <= 0) delete comprado[objeto.id];
        onCambia({ comprado });
    };

    return (
        <Seccion titulo="Equipo inicial">
            <div className="grid min-[480px]:grid-cols-2 gap-1.5">
                <Opcion tipo="radio" name="modo" marcada={valor.modo === 'clase'} onChange={() => onCambia({ modo: 'clase' })} titulo={T.equipoInicial} />
                <Opcion tipo="radio" name="modo" marcada={valor.modo === 'oro'} onChange={() => onCambia({ modo: 'oro' })} titulo="Dinero para comprar" detalle={clase.oro ? `${clase.oro.replace('x', ' × ')} ${T.moneda}` : ''} />
            </div>

            {valor.modo === 'clase' ? (
                <>
                    {clase.equipo.length === 0 && <p className="text-sm text-suave">Esta clase no trae equipo definido. Puedes comprarlo con dinero o añadirlo en la ficha.</p>}
                    {clase.equipo.map((alternativas, i) => (alternativas.length === 1
                        ? <p key={i} className={`${cajaCls} px-3 py-2 text-sm text-texto`}>Siempre: {describe(alternativas[0])}</p>
                        : (
                            <fieldset key={i} className="space-y-1.5">
                                <legend className="text-sm text-texto mb-1.5">Elige una opción</legend>
                                <div className="grid min-[480px]:grid-cols-2 gap-1.5">
                                    {alternativas.map((a, j) => (
                                        <Opcion key={j} tipo="radio" name={`grupo-${i}`} marcada={valor.grupos[i] === j} titulo={describe(a)} onChange={() => onCambia({ grupos: { ...valor.grupos, [i]: j } })} />
                                    ))}
                                </div>
                            </fieldset>
                        )))}
                    {[[T.raza, raza], ['Trasfondo', trasfondo]].map(([nombre, o]) => o?.datos && <p key={nombre} className={`${cajaCls} px-3 py-2 text-sm text-texto`}>Del {nombre.toLowerCase()}: {[describe(o.datos.equipo ?? {}), `${o.datos.oro ?? 0} ${T.moneda}`].filter(Boolean).join(' y ')}</p>)}
                </>
            ) : (
                <>
                    <div className="flex items-end gap-2">
                        <Campo etiqueta={`Dinero inicial (${T.moneda})`}>
                            <input type="number" inputMode="numeric" min={0} value={valor.oro ?? ''} onChange={(e) => onCambia({ oro: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })} className={inputCls} />
                        </Campo>
                        {clase.oro && <button type="button" className={botonCls} onClick={() => onCambia({ oro: tiraFormula(clase.oro).total, comprado: {} })}>Tirar {clase.oro.replace('x', ' × ')}</button>}
                    </div>
                    {valor.oro !== null && (
                        <>
                            <p className="text-sm text-suave">Te quedan <span className="font-bold text-acento">{equipo.oro} {T.moneda}</span>.</p>
                            {equipo.lista.length > 0 && (
                                <ul className="flex flex-wrap gap-1.5">
                                    {equipo.lista.map((o) => (
                                        <li key={o.id}><button type="button" onClick={() => pon(o, -1)} aria-label={`Quitar ${o.nombre}`} className={botonCls}>{o.nombre} ×{o.cantidad} <span aria-hidden="true">✕</span></button></li>
                                    ))}
                                </ul>
                            )}
                            <BuscadorObjetos objetos={enTienda} accion="Comprar" moneda={T.moneda} dinero={equipo.oro} onElige={(o) => pon(o, 1)} />
                        </>
                    )}
                </>
            )}
        </Seccion>
    );
}

function Linea({ nombre, valor }) {
    return <p><span className="text-tenue">{nombre}: </span><span className="text-texto">{valor || 'sin elegir'}</span></p>;
}
