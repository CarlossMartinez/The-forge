import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api';
import Elecciones from '../components/Characters/Elecciones';
import BarraVida from '../components/Ficha/BarraVida';
import Combate from '../components/Ficha/Combate';
import Conjuros from '../components/Ficha/Conjuros';
import Habilidades from '../components/Ficha/Habilidades';
import Inventario from '../components/Ficha/Inventario';
import { Aviso, Desplegable, Pagina, Seccion } from '../components/ui';
import { botonCls, cajaCls, conSigno, DETALLES, enlacePrincipalCls, inputCls, nombreClases, primerError, selectCls, tiraDado, tiraFormula } from '../utiles';

// [clave, nombre, nombre en la barra del móvil, icono]
const PESTANAS = [
    ['combate', 'Combate', 'Combate', 'M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M9.5 14.5 6 18M5 14l4 4M4 20l2-2M14.5 6.5 18 3h3v3l-3.5 3.5'],
    ['habilidades', 'Habilidades', 'Pruebas', 'M12 2 21 7v10l-9 5-9-5V7zM12 7l5 8H7zM12 2v5M21 7l-4 8M3 7l4 8M12 22l-5-7M12 22l5-7'],
    ['conjuros', 'Conjuros', 'Conjuros', 'M12 3l1.9 5.6a2 2 0 0 0 1.3 1.3L21 12l-5.8 2.1a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.6a2 2 0 0 0-1.3-1.3L3 12l5.8-2.1a2 2 0 0 0 1.3-1.3zM19 3v4M17 5h4'],
    ['inventario', 'Inventario', 'Equipo', 'M5 10a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v10a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M8 21v-5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v5M9 10h6'],
    ['rasgos', 'Rasgos', 'Rasgos', 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z'],
    ['historia', 'Historia', 'Historia', 'M12 6v14M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2z'],
];

export default function CharacterSheet() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [pj, setPj] = useState(null);
    const [pestana, setPestana] = useState('combate');
    const [tirada, setTirada] = useState(null);
    const [modo, setModo] = useState('normal');
    const [ocupado, setOcupado] = useState(false);
    const [error, setError] = useState('');
    const [aviso, setAviso] = useState('');
    const [menu, setMenu] = useState(false);

    useEffect(() => {
        let vigente = true;
        api.get(`/characters/${id}`)
            .then((r) => { if (vigente) setPj(r.data.character); })
            .catch((e) => { if (vigente) setError(e.response?.status === 404 ? 'Este personaje no existe.' : primerError(e)); });
        return () => { vigente = false; };
    }, [id]);

    // Cada cambio devuelve la ficha entera recalculada
    async function envia(metodo, ruta, datos) {
        setOcupado(true);
        setError('');
        setAviso('');
        try {
            const res = await api.request({ method: metodo, url: `/characters/${id}${ruta}`, data: datos });
            if (res.data.character) setPj(res.data.character);
            return res.data;
        } catch (e) {
            setError(primerError(e));
            return null;
        } finally {
            setOcupado(false);
        }
    }
    // Se ve al momento; si el servidor lo rechaza, vuelve a como estaba
    async function guarda(campos) {
        const antes = pj;
        setPj({ ...pj, ...campos });
        const res = await envia('put', '', campos);
        if (!res) setPj(antes);
        return res;
    }
    const pide = (metodo, ruta, datos) => envia(metodo, `/${ruta}`, datos);

    async function descansa(datos) {
        const res = await pide('post', 'descanso', datos);
        if (res) setAviso(`Descanso ${datos.tipo}: puntos de golpe recuperados, ${res.recuperado}.`);
    }

    function tira(nombre, bono) {
        const dados = [tiraDado(20), ...(modo === 'normal' ? [] : [tiraDado(20)])];
        const d = modo === 'desventaja' ? Math.min(...dados) : Math.max(...dados);
        setTirada({ nombre, detalle: `d20 (${dados.join(', ')}) ${conSigno(bono)}`, total: d + bono, critico: d === 20, pifia: d === 1 });
    }

    /**
     * Daño o curación. partes: [[fórmula, tipo], ...]; veces: proyectiles que se tiran juntos.
     * origen es con qué se ha atacado: tras un crítico con eso mismo se tira el doble de dados.
     */
    function tiraDados({ nombre, origen, partes, veces = 1, mitad }) {
        const critico = Boolean(origen && tirada?.critico && tirada.nombre === origen);
        const tiradas = Array.from({ length: veces }, () => partes).flat()
            .map(([formula, tipo]) => ({ formula, tipo, ...tiraFormula(formula, critico ? 2 : 1) }))
            .map((t) => ({ ...t, total: Math.max(0, t.total) }));
        const total = tiradas.reduce((suma, t) => suma + t.total, 0);
        const cadaUna = (t) => [t.formula, t.dados.length > 0 && `(${t.dados.join(', ')})`, partes.length > 1 && `${t.total} ${t.tipo ?? ''}`].filter(Boolean).join(' ');
        const detalle = veces > 1 && partes.length === 1
            ? `${veces} × (${partes[0][0]}): ${tiradas.map((t) => t.total).join(', ')}`
            : tiradas.map(cadaUna).join(' + ');
        setTirada({ nombre, detalle: `${critico ? 'crítico, ' : ''}${detalle}`, total, mitad: mitad ? Math.floor(total / 2) : null });
    }

    function abre(clave) {
        setPestana(clave);
        // En el móvil cada parte es una pantalla: empieza por arriba
        if (window.matchMedia('(width < 48rem)').matches) window.scrollTo(0, 0);
    }

    if (!pj) return <Pagina ancho="max-w-3xl">{error ? <Aviso tono="error">{error}</Aviso> : <p className="text-stone-500 text-sm text-center py-24">Cargando la ficha…</p>}</Pagina>;

    const f = pj.ficha;
    const pendientes = f.elecciones.filter((e) => e.pendientes > 0);
    // En el móvil, estos bloques solo salen en su pestaña
    const enMovil = (clave) => (pestana === clave ? '' : 'max-md:hidden');
    const visibles = PESTANAS.filter(([clave]) => clave !== 'conjuros' || f.conjuros.length || pj.spells.length);

    return (
        <Pagina ancho="max-w-3xl">
            <header className="flex items-center gap-4 max-md:gap-3 md:border-b border-stone-800 md:pb-4">
                {pj.image
                    ? <img src={pj.image} className="w-16 h-16 max-md:w-12 max-md:h-12 shrink-0 rounded-full object-cover border border-stone-700" alt="" />
                    : <div className="w-16 h-16 max-md:w-12 max-md:h-12 shrink-0 rounded-full bg-stone-900 border border-stone-700 flex items-center justify-center text-xl font-bold text-stone-400">{pj.name[0]}</div>}
                <div className="min-w-0 flex-1">
                    <h1 className="text-xl font-bold text-stone-100 break-words">{pj.name}</h1>
                    <p className="text-stone-400 text-xs mt-0.5">{[nombreClases(pj), pj.subclass_name].filter(Boolean).join(' · ')}</p>
                    <p className="text-stone-500 text-xs">{[pj.subrace_name ?? pj.race?.name, pj.background?.name, pj.alignment].filter(Boolean).join(' · ')}</p>
                </div>
                {pj.level < 20 && <Link to={`/Personaje/${id}/subir-nivel`} className="max-md:hidden shrink-0 px-3 py-2 border border-amber-700 text-amber-600 rounded-lg text-xs font-medium hover:bg-amber-700 hover:text-black transition-colors">Subir de nivel</Link>}
                <button type="button" aria-label="Más acciones" aria-expanded={menu} onClick={() => setMenu(!menu)} className={`md:hidden shrink-0 w-11 h-11 rounded border text-xl leading-none ${menu ? 'border-amber-700 text-amber-500' : 'border-stone-700 text-stone-300'}`}>⋯</button>
            </header>

            <Acciones abiertas={menu} pj={pj} pide={pide} envia={envia} ocupado={ocupado} onCompartido={(compartido) => setPj({ ...pj, compartido })}
                onIr={(ruta) => navigate(ruta)} />

            {/* Lo que se mira a cada momento, siempre a la vista en el móvil */}
            <div className="md:hidden sticky top-14 z-10 -mx-4 px-4 py-2 bg-stone-950 border-y border-stone-800 grid grid-cols-[1.5fr_1fr_1fr_1fr_1fr] gap-1 text-center">
                <Vital nombre="PG" valor={<>{pj.hp_current}<span className="text-xs font-normal text-stone-500">/{f.hp_max}</span>{pj.hp_temp > 0 && <span className="text-xs text-sky-400"> +{pj.hp_temp}</span>}</>}
                    etiqueta={`Puntos de golpe: ${pj.hp_current} de ${f.hp_max}`} rojo={pj.hp_current <= f.hp_max * 0.3} onClick={() => abre('combate')} />
                <Vital nombre="CA" valor={f.ca.total} />
                <Vital nombre="Inic." valor={conSigno(f.iniciativa)} etiqueta={`Tirar iniciativa, ${conSigno(f.iniciativa)}`} onClick={() => tira('Iniciativa', f.iniciativa)} />
                <Vital nombre="Vel." valor={f.velocidad} />
                <Vital nombre="Insp." valor={pj.inspiracion ? 'Sí' : 'No'} etiqueta="Inspiración" activo={pj.inspiracion} disabled={ocupado} onClick={() => guarda({ inspiracion: !pj.inspiracion })} />
            </div>

            {aviso && <Aviso>{aviso}</Aviso>}
            {pendientes.length > 0 && (
                <Aviso>Te quedan elecciones por hacer: {pendientes.map((e) => e.titulo).join(', ')}. <button type="button" className="underline" onClick={() => abre('rasgos')}>Elegir ahora</button></Aviso>
            )}

            <div className={`grid grid-cols-3 sm:grid-cols-6 gap-1.5 ${enMovil('habilidades')}`}>
                {Object.entries(f.caracteristicas).map(([siglas, c]) => (
                    <button key={siglas} type="button" onClick={() => tira(c.nombre, c.mod)} aria-label={`Tirar ${c.nombre}, ${conSigno(c.mod)}`} className={`${cajaCls} p-2 text-center hover:border-amber-700/60 transition-colors`}>
                        <p className="text-[10px] max-md:text-xs text-stone-500">{c.nombre}</p>
                        <p className="text-xl font-bold text-stone-100">{conSigno(c.mod)}</p>
                        <p className="text-xs text-stone-400">{c.valor}</p>
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 text-center max-md:hidden">
                <Numero nombre="CA" valor={f.ca.total} titulo={f.ca.manual ? 'Puesta a mano' : f.ca.desglose.map((d) => `${d.nombre} ${conSigno(d.valor)}`).join('\n')} />
                <button type="button" onClick={() => tira('Iniciativa', f.iniciativa)}><Numero nombre="Iniciativa" valor={conSigno(f.iniciativa)} /></button>
                <Numero nombre="Velocidad" valor={`${f.velocidad} pies`} />
                <Numero nombre="Competencia" valor={conSigno(f.competencia)} />
                <button type="button" disabled={ocupado} aria-pressed={pj.inspiracion} onClick={() => guarda({ inspiracion: !pj.inspiracion })}><Numero nombre="Inspiración" valor={pj.inspiracion ? 'Sí' : 'No'} activo={pj.inspiracion} /></button>
            </div>
            {!f.ca.manual && <p className={`text-xs text-stone-500 md:!mt-2 ${enMovil('combate')}`}>CA: {f.ca.desglose.filter((d) => d.valor).map((d) => `${d.nombre} ${d.valor}`).join(', ')}.</p>}

            <p className={`md:hidden text-sm text-stone-400 ${enMovil('habilidades')}`}>Competencia {conSigno(f.competencia)} · Percepción pasiva {f.percepcion_pasiva}</p>

            <div className={enMovil('combate')}><BarraVida pj={pj} guarda={guarda} descansa={descansa} ocupado={ocupado} /></div>

            <div role="tablist" aria-label="Partes de la ficha" className="max-md:hidden flex gap-1 overflow-x-auto border-b border-stone-800">
                {visibles.map(([clave, nombre]) => (
                    <button key={clave} role="tab" type="button" aria-selected={pestana === clave} onClick={() => setPestana(clave)}
                        className={`px-3 py-2 text-sm whitespace-nowrap border-b-2 transition-colors ${pestana === clave ? 'border-amber-600 text-amber-500' : 'border-transparent text-stone-400 hover:text-stone-200'}`}>
                        {nombre}
                    </button>
                ))}
            </div>

            <div role="tabpanel" className="pb-20 max-md:pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
                {pestana === 'combate' && <Combate pj={pj} tira={tira} tiraDados={tiraDados} guarda={guarda} ocupado={ocupado} />}
                {pestana === 'habilidades' && <Habilidades ficha={f} tira={tira} />}
                {pestana === 'conjuros' && <Conjuros pj={pj} pide={pide} tira={tira} tiraDados={tiraDados} ocupado={ocupado} />}
                {pestana === 'inventario' && <Inventario pj={pj} pide={pide} guarda={guarda} ocupado={ocupado} />}
                {pestana === 'rasgos' && (
                    <div className="space-y-5">
                        {pendientes.length > 0 && (
                            <Seccion titulo="Por elegir"><div className="space-y-5"><Elecciones lista={pendientes} disabled={ocupado} onElige={(clave, elegido) => pide('put', 'elecciones', { clave, elegido })} /></div></Seccion>
                        )}
                        <Seccion titulo="Rasgos y dotes">
                            {pj.passives.length + pj.feats.length === 0 && <p className="text-sm text-stone-400">Todavía no tiene rasgos.</p>}
                            {[...pj.feats.map((r) => ({ ...r, dote: true })), ...pj.passives].map((r) => <Desplegable key={`${r.dote ? 'd' : 'r'}${r.id}`} titulo={r.name} detalle={r.dote && 'Dote'}>{r.description}</Desplegable>)}
                        </Seccion>
                        {f.elecciones.some((e) => !e.pendientes) && (
                            <details>
                                <summary className="text-xs max-md:text-sm max-md:py-3 text-stone-500 cursor-pointer">Cambiar lo que ya has elegido</summary>
                                <div className="space-y-5 pt-3"><Elecciones lista={f.elecciones.filter((e) => !e.pendientes)} disabled={ocupado} onElige={(clave, elegido) => pide('put', 'elecciones', { clave, elegido })} /></div>
                            </details>
                        )}
                    </div>
                )}
                {pestana === 'historia' && <Historia pj={pj} guarda={guarda} />}
            </div>

            <div className="fixed inset-x-0 bottom-0 bg-stone-950 border-t border-stone-800 z-10 max-md:pb-[env(safe-area-inset-bottom)]">
                {/* Aquí se ve desde cualquier parte de la ficha */}
                {error && (
                    <div className="max-w-3xl mx-auto px-4 pt-2 flex items-start gap-2">
                        <div className="flex-1 min-w-0"><Aviso tono="error">{error}</Aviso></div>
                        <button type="button" aria-label="Cerrar el aviso" onClick={() => setError('')} className="shrink-0 w-8 h-8 max-md:w-11 max-md:h-11 text-stone-400 hover:text-stone-100">✕</button>
                    </div>
                )}
                <div className="max-w-3xl mx-auto px-4 py-2 flex items-center justify-between gap-3">
                    <p role="status" className="min-w-0 text-sm text-stone-400 max-md:leading-tight max-md:max-h-24 max-md:overflow-y-auto break-words">
                        {tirada ? <>{tirada.nombre}: <b className={`text-lg ${tirada.critico ? 'text-emerald-400' : tirada.pifia ? 'text-red-400' : 'text-amber-500'}`}>{tirada.total}</b> <span className="text-xs">{tirada.detalle}{tirada.critico && ' · 20 natural'}{tirada.pifia && ' · 1 natural'}{tirada.mitad != null && ` · la mitad: ${tirada.mitad}`}</span></> : 'Pulsa un número para tirar'}
                    </p>
                    <select aria-label="Cómo tiras el d20" value={modo} onChange={(e) => setModo(e.target.value)} className={`${selectCls} !w-auto shrink-0`}>
                        <option value="normal">Normal</option><option value="ventaja">Ventaja</option><option value="desventaja">Desventaja</option>
                    </select>
                </div>
                <div role="tablist" aria-label="Partes de la ficha" className="md:hidden flex border-t border-stone-800">
                    {visibles.map(([clave, , corto, icono]) => (
                        <button key={clave} role="tab" type="button" aria-selected={pestana === clave} onClick={() => abre(clave)}
                            className={`flex-1 min-w-0 min-h-14 flex flex-col items-center justify-center gap-0.5 text-[11px] ${pestana === clave ? 'text-amber-500 bg-amber-950/20' : 'text-stone-400'}`}>
                            <svg aria-hidden="true" viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current stroke-[1.6]" strokeLinecap="round" strokeLinejoin="round"><path d={icono} /></svg>
                            {corto}
                        </button>
                    ))}
                </div>
            </div>
        </Pagina>
    );
}

function Vital({ nombre, valor, etiqueta, activo, rojo, onClick, disabled }) {
    const contenido = (
        <>
            <span className="block text-[11px] leading-tight text-stone-500">{nombre}</span>
            <span className={`block text-base font-bold leading-tight whitespace-nowrap ${rojo ? 'text-red-400' : activo ? 'text-amber-500' : 'text-stone-100'}`}>{valor}</span>
        </>
    );
    return onClick
        ? <button type="button" aria-label={etiqueta} aria-pressed={activo} disabled={disabled} onClick={onClick} className="min-h-11 rounded border border-stone-800 bg-stone-900 active:border-amber-700">{contenido}</button>
        : <div className="min-h-11 flex flex-col justify-center">{contenido}</div>;
}

function Numero({ nombre, valor, titulo, activo }) {
    return (
        <div title={titulo} className={`${cajaCls} py-2 h-full ${activo ? '!border-amber-700' : ''}`}>
            <p className="text-[10px] text-stone-500">{nombre}</p>
            <p className={`text-lg font-bold ${activo ? 'text-amber-500' : 'text-stone-100'}`}>{valor}</p>
        </div>
    );
}

function Acciones({ abiertas, pj, pide, envia, ocupado, onCompartido, onIr }) {
    const [abierto, setAbierto] = useState(null);
    const [copiado, setCopiado] = useState(false);
    const enlace = pj.compartido && `${window.location.origin}/compartido/${pj.compartido}`;

    async function duplica() {
        const res = await envia('post', '/duplicar');
        if (res) onIr(`/Personaje/${res.character.id}`);
    }
    async function comparte(metodo) {
        const res = await pide(metodo, 'compartir');
        if (res) onCompartido(res.token);
    }
    async function copia() {
        try {
            await navigator.clipboard.writeText(enlace);
            setCopiado(true);
        } catch {
            setCopiado(false);
        }
    }
    async function borra() {
        if (await envia('delete', '')) onIr('/dashboard');
    }

    return (
        <div className={`space-y-2 ${abiertas ? '' : 'max-md:hidden'}`}>
            <div className="flex flex-wrap gap-1.5 max-md:grid max-md:grid-cols-2">
                {pj.level < 20 && <Link to={`/Personaje/${pj.id}/subir-nivel`} className={`${enlacePrincipalCls} md:hidden col-span-2`}>Subir de nivel</Link>}
                <Link to={`/Personaje/${pj.id}/editar`} className={`${botonCls} hover:border-amber-700`}>Editar</Link>
                <Link to={`/Personaje/${pj.id}/imprimir`} className={`${botonCls} hover:border-amber-700`}>PDF</Link>
                <button type="button" aria-expanded={abierto === 'compartir'} onClick={() => setAbierto(abierto === 'compartir' ? null : 'compartir')} className={botonCls}>Compartir</button>
                <button type="button" disabled={ocupado} onClick={duplica} className={botonCls}>Duplicar</button>
                <button type="button" aria-expanded={abierto === 'borrar'} onClick={() => setAbierto(abierto === 'borrar' ? null : 'borrar')} className={botonCls}>Eliminar</button>
            </div>
            {abierto === 'compartir' && (
                <div className={`${cajaCls} p-3 space-y-2 text-xs max-md:text-sm text-stone-400`}>
                    {enlace ? (
                        <>
                            <p>Quien tenga este enlace puede ver la ficha, sin tus notas y sin cambiar nada.</p>
                            <input readOnly aria-label="Enlace de la ficha" value={enlace} onFocus={(e) => e.target.select()} className={inputCls} />
                            <div className="flex gap-1.5">
                                <button type="button" onClick={copia} className={botonCls}>{copiado ? 'Copiado' : 'Copiar enlace'}</button>
                                <button type="button" disabled={ocupado} onClick={() => comparte('delete')} className={botonCls}>Dejar de compartir</button>
                            </div>
                        </>
                    ) : (
                        <>
                            <p>Se crea un enlace para que cualquiera que lo tenga pueda ver la ficha, sin tus notas y sin cambiar nada.</p>
                            <button type="button" disabled={ocupado} onClick={() => comparte('post')} className={botonCls}>Crear enlace</button>
                        </>
                    )}
                </div>
            )}
            {abierto === 'borrar' && (
                <div className={`${cajaCls} p-3 space-y-2 text-xs max-md:text-sm text-stone-400`}>
                    <p>{pj.name} dejará de aparecer entre tus personajes y su enlace compartido dejará de funcionar.</p>
                    <div className="flex gap-1.5">
                        <button type="button" disabled={ocupado} onClick={borra} className={`${botonCls} !border-red-800 text-red-300`}>Eliminar personaje</button>
                        <button type="button" onClick={() => setAbierto(null)} className={botonCls}>Cancelar</button>
                    </div>
                </div>
            )}
        </div>
    );
}

function Historia({ pj, guarda }) {
    const textos = DETALLES.filter(([clave]) => clave !== 'notas' && pj.detalles[clave]);

    return (
        <div className="space-y-5">
            {pj.description && <p className="text-sm text-stone-300">{pj.description}</p>}
            {textos.map(([clave, nombre]) => <Seccion key={clave} titulo={nombre}><p className="text-sm text-stone-300 whitespace-pre-line leading-relaxed">{pj.detalles[clave]}</p></Seccion>)}
            {textos.length === 0 && <p className="text-sm text-stone-400">Aún no has escrito nada. <Link className="underline" to={`/Personaje/${pj.id}/editar`}>Escribir su historia</Link></p>}
            <Seccion titulo="Notas de partida">
                <textarea key={pj.detalles.notas ?? ''} aria-label="Notas de partida" rows={8} defaultValue={pj.detalles.notas ?? ''} className={inputCls}
                    onBlur={(e) => e.target.value !== (pj.detalles.notas ?? '') && guarda({ detalles: { ...pj.detalles, notas: e.target.value } })} />
                <p className="text-xs text-stone-500">Se guardan al salir del cuadro. No aparecen en la ficha compartida.</p>
            </Seccion>
        </div>
    );
}
