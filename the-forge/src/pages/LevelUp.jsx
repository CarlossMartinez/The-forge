import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Navbar from '../components/NavBar/Navbar';
import api from '../api';

const cajaCls = 'bg-stone-900 border border-stone-800 rounded';
const selectCls = 'w-full bg-stone-900 border border-stone-700 rounded px-3 py-2 text-sm text-stone-100 outline-none focus:border-amber-600 transition-colors cursor-pointer';

const conSigno = (n) => (n >= 0 ? `+${n}` : `${n}`);
const primerError = (e) =>
    Object.values(e.response?.data?.errors ?? {})[0]?.[0] ?? e.response?.data?.message ?? 'No se pudo conectar con el servidor.';

// Todo lo que se elige al subir. Se vacía al cambiar de clase o de subclase, porque cambian las opciones
const SIN_ELEGIR = { hpMetodo: 'media', tirada: '', tipoMejora: 'caracteristicas', puntos: {}, dote: '', hechizos: [], olvidado: '' };

export default function LevelUp() {
    const { id } = useParams();
    const navigate = useNavigate();

    // Clase y subclase que se piden al servidor. Vacías, el servidor propone la clase principal
    const [peticion, setPeticion] = useState({ clase: '', subclase: '' });
    const [opciones, setOpciones] = useState(null);
    const [eleccion, setEleccion] = useState(SIN_ELEGIR);
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let vigente = true;
        api.get(`/characters/${id}/level-up`, {
            params: { clase_id: peticion.clase || undefined, subclass_id: peticion.subclase || undefined },
        })
            .then((res) => { if (vigente) setOpciones(res.data); })
            .catch((e) => { if (vigente) setError(primerError(e)); })
            .finally(() => { if (vigente) setCargando(false); });
        return () => { vigente = false; };
    }, [id, peticion]);

    const cambia = (campos) => setEleccion((prev) => ({ ...prev, ...campos }));

    function pide(nueva) {
        setPeticion(nueva);
        setEleccion((prev) => ({ ...SIN_ELEGIR, hpMetodo: prev.hpMetodo, tirada: nueva.clase === peticion.clase ? prev.tirada : '' }));
        setError('');
        setCargando(true);
    }

    if (!opciones) return (
        <Pagina>
            {error
                ? <Aviso tono="error">{error}</Aviso>
                : <p className="text-stone-500 text-sm text-center py-24">Cargando subida de nivel…</p>}
            {error && <BotonVolver onClick={() => navigate(-1)} />}
        </Pagina>
    );

    const { clase, clases, subclase, mejora, rasgos, escalas, hechizos, espacios, competencia, experiencia } = opciones;

    // --- Puntos de golpe ---
    const con = mejora.caracteristicas.find((s) => s.name.toUpperCase().startsWith('CON'));
    const conDespues = con && eleccion.tipoMejora === 'caracteristicas'
        ? Math.floor((con.value + (eleccion.puntos[con.id] ?? 0) - 10) / 2)
        : opciones.mod_constitucion;
    const dado = eleccion.hpMetodo === 'media' ? clase.media : Number(eleccion.tirada);
    const tiradaValida = Number.isInteger(dado) && dado >= 1 && dado <= clase.hit_die;
    const hpPorConstitucion = (conDespues - opciones.mod_constitucion) * opciones.nivel_actual;
    const hpGanados = Math.max(1, dado + conDespues) + hpPorConstitucion;

    // --- Mejora de característica o dote ---
    const margen = mejora.caracteristicas.reduce((total, s) => total + Math.max(0, mejora.maximo - s.value), 0);
    const aRepartir = Math.min(2, margen);
    const repartidos = Object.values(eleccion.puntos).reduce((a, b) => a + b, 0);
    const mejoraLista = !mejora.elegir
        || (eleccion.tipoMejora === 'dote' ? Boolean(eleccion.dote) : repartidos === aRepartir);

    // --- Hechizos ---
    const elegidos = (hechizos?.opciones ?? []).filter((h) => eleccion.hechizos.includes(h.id));
    const trucosElegidos = elegidos.filter((h) => h.level === 0).length;
    const conjurosElegidos = elegidos.length - trucosElegidos;
    const maxConjuros = hechizos?.conjuros == null ? null : hechizos.conjuros + (eleccion.olvidado ? 1 : 0);
    const cambioListo = !eleccion.olvidado || conjurosElegidos > 0;
    const hechizosListos = cambioListo && (maxConjuros === null || conjurosElegidos <= maxConjuros);

    const subclaseLista = !subclase.opciones.length || Boolean(peticion.subclase);
    const pendiente = !subclaseLista ? 'Elige una subclase.'
        : !tiradaValida ? `Tira el dado o escribe un resultado entre 1 y ${clase.hit_die}.`
        : !mejoraLista ? 'Elige la mejora de característica o una dote.'
        : !cambioListo ? 'Elige el conjuro que sustituye al que olvidas.'
        : !hechizosListos ? 'Has elegido más conjuros de los que puedes aprender.'
        : '';

    function reparte(stat, cambio) {
        const nuevo = (eleccion.puntos[stat.id] ?? 0) + cambio;
        const puntos = { ...eleccion.puntos, [stat.id]: nuevo };
        if (nuevo === 0) delete puntos[stat.id];
        cambia({ puntos });
    }

    function alternaHechizo(hechizo) {
        cambia({
            hechizos: eleccion.hechizos.includes(hechizo.id)
                ? eleccion.hechizos.filter((h) => h !== hechizo.id)
                : [...eleccion.hechizos, hechizo.id],
        });
    }

    async function sube(e) {
        e.preventDefault();
        setGuardando(true);
        setError('');
        try {
            const res = await api.post(`/characters/${id}/level-up`, {
                nivel: opciones.nivel_nuevo,
                clase_id: clase.id,
                subclass_id: peticion.subclase || null,
                hp_metodo: eleccion.hpMetodo,
                hp_tirada: eleccion.hpMetodo === 'dado' ? dado : null,
                mejora: !mejora.elegir ? null
                    : eleccion.tipoMejora === 'dote' ? { feat_id: Number(eleccion.dote) }
                    : { caracteristicas: Object.entries(eleccion.puntos).map(([stat, puntos]) => ({ id: Number(stat), puntos })) },
                hechizos: eleccion.hechizos,
                hechizo_olvidado: eleccion.olvidado ? Number(eleccion.olvidado) : null,
            });
            navigate(`/Personaje/${id}`, { replace: true, state: { character: res.data.character } });
            window.scrollTo(0, 0);
        } catch (err) {
            setError(primerError(err));
            setGuardando(false);
        }
    }

    return (
        <Pagina>
            <header className="border-b border-stone-800 pb-4">
                <p className="text-xs text-stone-500 uppercase tracking-widest mb-1">Subida de nivel</p>
                <h1 className="text-2xl font-bold text-stone-100">
                    Nivel {opciones.nivel_actual} <span className="text-stone-600">→</span> <span className="text-amber-500">{opciones.nivel_nuevo}</span>
                </h1>
            </header>

            {!experiencia.suficiente && (
                <Aviso>
                    Por experiencia, el nivel {opciones.nivel_nuevo} pide {experiencia.necesaria} XP y tienes {experiencia.actual}.
                    Puedes subir igualmente si tu mesa juega por hitos.
                </Aviso>
            )}

            <form onSubmit={sube} aria-busy={cargando || guardando}>
                <fieldset disabled={cargando || guardando} className="space-y-6 disabled:opacity-60 transition-opacity">
                    <Seccion titulo="Clase">
                        <select aria-label="Clase en la que subes" value={clase.id} onChange={(e) => pide({ clase: e.target.value, subclase: '' })} className={selectCls}>
                            <optgroup label="Tus clases">
                                {clases.filter((c) => c.nivel > 0).map((c) => <option key={c.id} value={c.id}>{c.name} {c.nivel} → {c.nivel + 1}</option>)}
                            </optgroup>
                            <optgroup label="Multiclase">
                                {clases.filter((c) => c.nivel === 0).map((c) => (
                                    <option key={c.id} value={c.id} disabled={!c.disponible}>
                                        {c.name} ({c.manual_code}){c.motivo ? ` — ${c.motivo}` : ''}
                                    </option>
                                ))}
                            </optgroup>
                        </select>
                    </Seccion>

                    {subclase.elegir && (
                        <Seccion titulo="Subclase">
                            {subclase.opciones.length === 0
                                ? <p className="text-sm text-stone-400">Aún no hay subclases de {clase.name} en los manuales que puedes usar. Podrás elegirla en una próxima subida.</p>
                                : subclase.opciones.map((s) => (
                                    <Opcion key={s.id} tipo="radio" name="subclase" marcada={peticion.subclase === s.id}
                                        onChange={() => pide({ clase: clase.id, subclase: s.id })}
                                        titulo={s.name} detalle={s.manual_code} descripcion={s.description} />
                                ))}
                        </Seccion>
                    )}

                    <Seccion titulo="Puntos de golpe">
                        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-1.5">
                            <Opcion tipo="radio" name="hp" marcada={eleccion.hpMetodo === 'media'} onChange={() => cambia({ hpMetodo: 'media' })}
                                titulo={`Media (${clase.media})`} />
                            <Opcion tipo="radio" name="hp" marcada={eleccion.hpMetodo === 'dado'} onChange={() => cambia({ hpMetodo: 'dado' })}
                                titulo={`Tirar 1d${clase.hit_die}`} />
                        </div>
                        {eleccion.hpMetodo === 'dado' && (
                            <div className="flex gap-2">
                                <input type="number" min={1} max={clase.hit_die} value={eleccion.tirada} aria-label="Resultado del dado"
                                    onChange={(e) => cambia({ tirada: e.target.value })} placeholder="Resultado"
                                    className="w-32 bg-stone-900 border border-stone-700 rounded px-3 py-2 text-sm text-stone-100 outline-none focus:border-amber-600" />
                                <button type="button" onClick={() => cambia({ tirada: String(Math.ceil(Math.random() * clase.hit_die)) })}
                                    className="px-4 py-2 border border-stone-700 hover:border-amber-700 rounded text-sm text-stone-200 transition-colors">
                                    Tirar el dado
                                </button>
                            </div>
                        )}
                        {tiradaValida && (
                            <p className="text-sm text-stone-400">
                                {dado} {conSigno(conDespues)} (CON){hpPorConstitucion !== 0 && ` ${conSigno(hpPorConstitucion)} (niveles anteriores)`} = <span className="font-bold text-amber-500">{conSigno(hpGanados)} PG</span>
                            </p>
                        )}
                    </Seccion>

                    {mejora.elegir && (
                        <Seccion titulo="Mejora de característica o dote">
                            <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-1.5">
                                <Opcion tipo="radio" name="mejora" marcada={eleccion.tipoMejora === 'caracteristicas'}
                                    onChange={() => cambia({ tipoMejora: 'caracteristicas', dote: '' })} titulo="Subir características" />
                                <Opcion tipo="radio" name="mejora" marcada={eleccion.tipoMejora === 'dote'}
                                    onChange={() => cambia({ tipoMejora: 'dote', puntos: {} })} titulo="Elegir una dote" />
                            </div>
                            {eleccion.tipoMejora === 'caracteristicas' ? (
                                <>
                                    <p className="text-xs text-stone-500">Puntos por repartir: {aRepartir - repartidos}. Máximo {mejora.maximo} en cada una.</p>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                        {mejora.caracteristicas.map((s) => {
                                            const suma = eleccion.puntos[s.id] ?? 0;
                                            return (
                                                <div key={s.id} className={`${cajaCls} p-2 text-center`}>
                                                    <p className="text-[10px] text-stone-500 uppercase tracking-wider">{s.name}</p>
                                                    <div className="flex items-center justify-between mt-1">
                                                        <BotonPunto etiqueta={`Quitar un punto a ${s.name}`} disabled={!suma} onClick={() => reparte(s, -1)}>-</BotonPunto>
                                                        <span className={`font-bold ${suma ? 'text-amber-500' : 'text-stone-100'}`}>{s.value + suma}</span>
                                                        <BotonPunto etiqueta={`Añadir un punto a ${s.name}`} disabled={repartidos >= aRepartir || s.value + suma >= mejora.maximo} onClick={() => reparte(s, 1)}>+</BotonPunto>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </>
                            ) : mejora.dotes.length === 0
                                ? <p className="text-sm text-stone-400">No quedan dotes en los manuales que puedes usar.</p>
                                : mejora.dotes.map((d) => (
                                    <Opcion key={d.id} tipo="radio" name="dote" marcada={eleccion.dote === d.id} onChange={() => cambia({ dote: d.id })}
                                        titulo={d.name} detalle={d.manual_code} descripcion={d.description} />
                                ))}
                        </Seccion>
                    )}

                    {hechizos && (
                        <Seccion titulo="Hechizos">
                            <p className="text-xs text-stone-500">
                                {hechizos.trucos !== 0 && <>Trucos: {trucosElegidos}{hechizos.trucos !== null && ` de ${hechizos.trucos}`}. </>}
                                {hechizos.nivel_maximo > 0 && <>Conjuros hasta nivel {hechizos.nivel_maximo}: {conjurosElegidos}{maxConjuros !== null && ` de ${maxConjuros}`}. </>}
                                {hechizos.conjuros === null && 'Los que marques se añaden a tu ficha para poder prepararlos.'}
                            </p>
                            {hechizos.cambiables.length > 0 && (
                                <label className="block text-xs text-stone-500">
                                    Cambiar un conjuro que ya conoces (opcional)
                                    <select value={eleccion.olvidado} onChange={(e) => cambia({ olvidado: e.target.value })} className={`${selectCls} mt-1`}>
                                        <option value="">No cambiar ninguno</option>
                                        {hechizos.cambiables.map((h) => <option key={h.id} value={h.id}>Olvidar {h.name}</option>)}
                                    </select>
                                </label>
                            )}
                            {hechizos.opciones.length === 0 && <p className="text-sm text-stone-400">No quedan hechizos por aprender en los manuales que puedes usar.</p>}
                            {hechizos.opciones.map((h) => {
                                const marcado = eleccion.hechizos.includes(h.id);
                                const lleno = h.level === 0
                                    ? hechizos.trucos !== null && trucosElegidos >= hechizos.trucos
                                    : maxConjuros !== null && conjurosElegidos >= maxConjuros;
                                return (
                                    <Opcion key={h.id} tipo="checkbox" marcada={marcado} disabled={!marcado && lleno} onChange={() => alternaHechizo(h)}
                                        titulo={h.name} detalle={h.level === 0 ? 'Truco' : `Nivel ${h.level}`} descripcion={h.description} />
                                );
                            })}
                        </Seccion>
                    )}

                    <Seccion titulo="Lo que ganas">
                        <div className="flex flex-wrap gap-1.5">
                            <Cambio nombre="Competencia" antes={conSigno(competencia.antes)} despues={conSigno(competencia.despues)} />
                            {escalas.map((e) => <Cambio key={e.nombre} nombre={e.nombre} antes={e.antes} despues={e.despues} />)}
                            {Object.entries(espacios.despues)
                                .filter(([nivel, total]) => total !== espacios.antes[nivel])
                                .map(([nivel, total]) => <Cambio key={nivel} nombre={`Espacios de nivel ${nivel}`} antes={espacios.antes[nivel] ?? 0} despues={total} />)}
                        </div>
                        {rasgos.length === 0
                            ? <p className="text-sm text-stone-400">No hay rasgos nuevos en este nivel.</p>
                            : rasgos.map((r) => (
                                <div key={r.id} className={`${cajaCls} px-3 py-2`}>
                                    <span className="text-stone-200 text-sm font-medium">{r.name}</span>
                                    <p className="text-stone-500 text-xs mt-1 leading-relaxed">{r.description}</p>
                                </div>
                            ))}
                    </Seccion>

                    {error && <Aviso tono="error">{error}</Aviso>}
                    {pendiente && <p className="text-xs text-stone-500 text-center">{pendiente}</p>}
                    <button type="submit" disabled={Boolean(pendiente)}
                        className="w-full py-2.5 border border-amber-700 text-amber-600 rounded-lg text-sm font-medium enabled:hover:bg-amber-700 enabled:hover:text-black disabled:opacity-40 transition-colors">
                        {guardando ? 'Subiendo…' : `Subir a nivel ${opciones.nivel_nuevo}`}
                    </button>
                </fieldset>
            </form>
            <BotonVolver onClick={() => navigate(-1)} />
        </Pagina>
    );
}

function Pagina({ children }) {
    return (
        <div className="min-h-screen bg-stone-950 text-stone-200 antialiased">
            <Navbar />
            <main className="max-w-xl mx-auto p-4 space-y-5 pb-12">{children}</main>
        </div>
    );
}

function Seccion({ titulo, children }) {
    return (
        <section className="space-y-2">
            <h2 className="text-xs text-stone-500 uppercase tracking-wider">{titulo}</h2>
            {children}
        </section>
    );
}

function Opcion({ tipo, name, marcada, disabled, onChange, titulo, detalle, descripcion }) {
    return (
        <label className={`flex items-start gap-3 rounded border px-3 py-2 transition-colors ${marcada ? 'border-amber-700 bg-amber-950/20' : 'border-stone-800 bg-stone-900'} ${disabled ? 'opacity-40' : 'cursor-pointer hover:border-amber-700/60'}`}>
            <input type={tipo} name={name} checked={marcada} disabled={disabled} onChange={onChange} className="accent-amber-600 mt-1" />
            <span className="min-w-0">
                <span className="text-stone-200 text-sm font-medium">{titulo}</span>
                {detalle && <span className="text-stone-500 text-xs ml-2">{detalle}</span>}
                {descripcion && <span className="block text-stone-500 text-xs mt-0.5 leading-relaxed">{descripcion}</span>}
            </span>
        </label>
    );
}

function BotonPunto({ etiqueta, children, ...props }) {
    return (
        <button type="button" aria-label={etiqueta} {...props}
            className="w-8 h-8 rounded bg-stone-950 border border-stone-800 text-stone-300 font-bold text-sm enabled:hover:border-amber-700 disabled:opacity-30 transition-colors">
            {children}
        </button>
    );
}

function Cambio({ nombre, antes, despues }) {
    return (
        <span className={`${cajaCls} px-2.5 py-1 text-xs`}>
            <span className="text-stone-500">{nombre} </span>
            {antes === despues || antes == null
                ? <span className="text-stone-100 font-medium">{despues}</span>
                : <span className="text-stone-100 font-medium">{antes} → <span className="text-amber-500">{despues}</span></span>}
        </span>
    );
}

function Aviso({ tono, children }) {
    const color = tono === 'error' ? 'border-red-800 bg-red-950/40 text-red-300' : 'border-amber-900 bg-amber-950/20 text-amber-200/80';
    return <p role={tono === 'error' ? 'alert' : undefined} className={`rounded border px-3 py-2 text-xs leading-relaxed ${color}`}>{children}</p>;
}

function BotonVolver({ onClick }) {
    return <button type="button" onClick={onClick} className="w-full text-xs text-stone-500 hover:text-stone-300 transition-colors">Volver sin subir</button>;
}
