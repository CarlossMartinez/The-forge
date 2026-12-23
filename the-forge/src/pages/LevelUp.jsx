import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api';
import ListaConjuros from '../components/Characters/ListaConjuros';
import { Aviso, BarraAcciones, BotonPunto, Campo, Opcion, Pagina, Seccion } from '../components/ui';
import { botonCls, botonPrincipalCls, cajaCls, conSigno, inputCls, nombreDeCaracteristica, primerError, selectCls } from '../utiles';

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
        <Pagina ancho="max-w-3xl">
            {error
                ? <Aviso tono="error">{error}</Aviso>
                : <p className="text-tenue text-sm text-center py-24">Cargando subida de nivel…</p>}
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
    const faltan = {
        trucos: Math.max(0, Math.min(hechizos?.trucos ?? 0, (hechizos?.opciones ?? []).filter((h) => h.level === 0).length) - trucosElegidos),
        conjuros: Math.max(0, Math.min(maxConjuros ?? 0, (hechizos?.opciones ?? []).filter((h) => h.level > 0).length) - conjurosElegidos),
    };
    // Si en este nivel sube la característica con la que lanza, también prepara más
    const lanza = hechizos?.preparados && mejora.caracteristicas.find((s) => s.name.toUpperCase().startsWith(hechizos.preparados.caracteristica));
    const subeMod = lanza ? Math.floor((lanza.value + (eleccion.puntos[lanza.id] ?? 0) - 10) / 2) - Math.floor((lanza.value - 10) / 2) : 0;
    const preparados = hechizos?.preparados && { antes: hechizos.preparados.antes, despues: hechizos.preparados.despues && hechizos.preparados.despues + subeMod };
    const hechizosListos = cambioListo && (maxConjuros === null || conjurosElegidos <= maxConjuros);

    const subclaseLista = !subclase.opciones.length || Boolean(peticion.subclase);
    const pendiente = !subclaseLista ? 'Elige una subclase.'
        : !tiradaValida ? `Tira el dado o escribe un resultado entre 1 y ${clase.hit_die}.`
        : !mejoraLista ? 'Elige la mejora de característica o una dote.'
        : !cambioListo ? 'Elige el conjuro que sustituye al que olvidas.'
        : !hechizosListos ? 'Has elegido más conjuros de los que puedes aprender.'
        : '';
    // Se puede subir igual: lo que falte se añade luego en la ficha
    const recuerda = faltan.trucos + faltan.conjuros > 0
        && `Aún puedes elegir ${[faltan.trucos && `${faltan.trucos} ${faltan.trucos === 1 ? 'truco' : 'trucos'}`, faltan.conjuros && `${faltan.conjuros} ${faltan.conjuros === 1 ? 'conjuro' : 'conjuros'}`].filter(Boolean).join(' y ')}.`;

    function reparte(stat, cambio) {
        const nuevo = (eleccion.puntos[stat.id] ?? 0) + cambio;
        const puntos = { ...eleccion.puntos, [stat.id]: nuevo };
        if (nuevo === 0) delete puntos[stat.id];
        cambia({ puntos });
    }

    function alternaHechizo(hechizo) {
        cambia({
            hechizos: eleccion.hechizos.includes(hechizo)
                ? eleccion.hechizos.filter((h) => h !== hechizo)
                : [...eleccion.hechizos, hechizo],
        });
    }

    async function sube(e) {
        e.preventDefault();
        setGuardando(true);
        setError('');
        try {
            await api.post(`/characters/${id}/level-up`, {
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
            navigate(`/Personaje/${id}`, { replace: true });
            window.scrollTo(0, 0);
        } catch (err) {
            setError(primerError(err));
            setGuardando(false);
        }
    }

    return (
        <Pagina ancho="max-w-3xl" barra>
            <header className="border-b border-borde pb-4">
                <p className="text-xs text-tenue">Subida de nivel</p>
                <h1 className="text-2xl font-bold text-titulo">
                    Nivel {opciones.nivel_actual} <span className="text-tenue">→</span> <span className="text-acento">{opciones.nivel_nuevo}</span>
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
                                ? <p className="text-sm text-suave">Aún no hay subclases de {clase.name} en los manuales que puedes usar. Podrás elegirla en una próxima subida.</p>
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
                            <div className="flex items-center gap-2">
                                <input type="number" min={1} max={clase.hit_die} value={eleccion.tirada} aria-label="Resultado del dado"
                                    onChange={(e) => cambia({ tirada: e.target.value })} placeholder="Resultado"
                                    className={`${inputCls} max-w-32`} />
                                <button type="button" onClick={() => cambia({ tirada: String(Math.ceil(Math.random() * clase.hit_die)) })} className={botonCls}>
                                    Tirar el dado
                                </button>
                            </div>
                        )}
                        {tiradaValida && (
                            <p className="text-sm text-suave">
                                {dado} {conSigno(conDespues)} (CON){hpPorConstitucion !== 0 && ` ${conSigno(hpPorConstitucion)} (niveles anteriores)`} = <span className="font-bold text-acento">{conSigno(hpGanados)} PG</span>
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
                                    <p className="text-xs text-tenue">Puntos por repartir: {aRepartir - repartidos}. Máximo {mejora.maximo} en cada una.</p>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                        {mejora.caracteristicas.map((s) => {
                                            const suma = eleccion.puntos[s.id] ?? 0;
                                            return (
                                                <div key={s.id} className={`${cajaCls} p-2 text-center`}>
                                                    <p className="text-[11px] text-tenue uppercase tracking-wider">{nombreDeCaracteristica(s.name)}</p>
                                                    <div className="flex items-center justify-between mt-1">
                                                        <BotonPunto etiqueta={`Quitar un punto a ${nombreDeCaracteristica(s.name)}`} disabled={!suma} onClick={() => reparte(s, -1)}>-</BotonPunto>
                                                        <span className={`font-bold ${suma ? 'text-acento' : 'text-titulo'}`}>{s.value + suma}</span>
                                                        <BotonPunto etiqueta={`Añadir un punto a ${nombreDeCaracteristica(s.name)}`} disabled={repartidos >= aRepartir || s.value + suma >= mejora.maximo} onClick={() => reparte(s, 1)}>+</BotonPunto>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </>
                            ) : mejora.dotes.length === 0
                                ? <p className="text-sm text-suave">No quedan dotes en los manuales que puedes usar.</p>
                                : mejora.dotes.map((d) => (
                                    <Opcion key={d.id} tipo="radio" name="dote" marcada={eleccion.dote === d.id} onChange={() => cambia({ dote: d.id })}
                                        titulo={d.name} detalle={d.manual_code} descripcion={d.description} />
                                ))}
                        </Seccion>
                    )}

                    {hechizos && (
                        <Seccion titulo="Hechizos">
                            <p className="text-sm text-suave">
                                {hechizos.modo === 'known' ? 'Los que aprendas quedan siempre listos.'
                                    : hechizos.modo === 'spellbook' ? 'Los que elijas se copian en tu libro.'
                                    : 'Ya conoces toda la lista de tu clase. Marca los que quieras tener en la ficha para prepararlos.'}
                                {preparados?.despues > 0 && ` Podrás tener ${preparados.despues} preparados a la vez.`}
                            </p>
                            {hechizos.siempre.length > 0 && <Aviso>Tu subclase te da siempre preparados {hechizos.siempre.map((h) => h.name).join(' y ')}. No cuentan para el límite.</Aviso>}
                            {hechizos.cambiables.length > 0 && (
                                <Campo etiqueta="Cambiar un conjuro que ya conoces (opcional)">
                                    <select value={eleccion.olvidado} onChange={(e) => cambia({ olvidado: e.target.value })} className={selectCls}>
                                        <option value="">No cambiar ninguno</option>
                                        {hechizos.cambiables.map((h) => <option key={h.id} value={h.id}>Olvidar {h.name}</option>)}
                                    </select>
                                </Campo>
                            )}
                            {hechizos.opciones.length === 0
                                ? <p className="text-sm text-suave">No quedan hechizos por aprender en los manuales que puedes usar.</p>
                                : <ListaConjuros key={`${clase.id}-${peticion.subclase}`} opciones={hechizos.opciones} elegidos={eleccion.hechizos} limites={{ trucos: hechizos.trucos, conjuros: maxConjuros }}
                                    nombre={hechizos.modo === 'spellbook' ? 'Para tu libro' : hechizos.modo === 'known' ? 'Conjuros nuevos' : 'Para tu ficha'} onAlterna={alternaHechizo} />}
                        </Seccion>
                    )}

                    <Seccion titulo="Lo que ganas">
                        <div className="flex flex-wrap gap-1.5">
                            <Cambio nombre="Competencia" antes={conSigno(competencia.antes)} despues={conSigno(competencia.despues)} />
                            {preparados && preparados.despues !== preparados.antes && <Cambio nombre="Conjuros preparados a la vez" antes={preparados.antes} despues={preparados.despues} />}
                            {escalas.map((e) => <Cambio key={e.nombre} nombre={e.nombre} antes={e.antes} despues={e.despues} />)}
                            {Object.entries(espacios.despues)
                                .filter(([nivel, total]) => total !== espacios.antes[nivel])
                                .map(([nivel, total]) => <Cambio key={nivel} nombre={`Espacios de nivel ${nivel}`} antes={espacios.antes[nivel] ?? 0} despues={total} />)}
                        </div>
                        {rasgos.length === 0
                            ? <p className="text-sm text-suave">No hay rasgos nuevos en este nivel.</p>
                            : rasgos.map((r) => (
                                <div key={r.id} className={`${cajaCls} px-3 py-2`}>
                                    <span className="text-texto text-sm font-medium">{r.name}</span>
                                    <p className="text-suave text-xs mt-1 leading-relaxed">{r.description}</p>
                                </div>
                            ))}
                    </Seccion>

                </fieldset>

                <div className="space-y-3 pt-6">
                    {error && <Aviso tono="error">{error}</Aviso>}
                    <BarraAcciones nota={pendiente || recuerda}>
                        <BotonVolver onClick={() => navigate(-1)} />
                        <button type="submit" disabled={Boolean(pendiente) || cargando || guardando} className={botonPrincipalCls}>
                            {guardando ? 'Subiendo…' : `Subir a nivel ${opciones.nivel_nuevo}`}
                        </button>
                    </BarraAcciones>
                </div>
            </form>
        </Pagina>
    );
}

function Cambio({ nombre, antes, despues }) {
    return (
        <span className={`${cajaCls} px-2.5 py-1 text-xs`}>
            <span className="text-tenue">{nombre} </span>
            {antes === despues || antes == null
                ? <span className="text-titulo font-medium">{despues}</span>
                : <span className="text-titulo font-medium">{antes} → <span className="text-acento">{despues}</span></span>}
        </span>
    );
}

function BotonVolver({ onClick }) {
    return <button type="button" onClick={onClick} className={botonCls}>Volver sin subir</button>;
}
