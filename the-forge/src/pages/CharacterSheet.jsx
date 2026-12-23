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
import { botonCls, cajaCls, conSigno, DETALLES, inputCls, nombreClases, primerError, selectCls, tiraDado, tiraFormula } from '../utiles';

const PESTANAS = [['combate', 'Combate'], ['habilidades', 'Habilidades'], ['conjuros', 'Conjuros'], ['inventario', 'Inventario'], ['rasgos', 'Rasgos'], ['historia', 'Historia']];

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

    function tiraDanio(nombre, formula, bono) {
        // Tras un crítico se tira el doble de dados
        const critico = Boolean(tirada?.critico);
        const { total, dados } = tiraFormula(formula, critico ? 2 : 1);
        setTirada({ nombre, detalle: `${critico ? 'crítico, ' : ''}${formula}${dados.length ? ` (${dados.join(', ')})` : ''} ${conSigno(bono)}`, total: Math.max(0, total + bono) });
    }

    if (!pj) return <Pagina ancho="max-w-3xl">{error ? <Aviso tono="error">{error}</Aviso> : <p className="text-stone-500 text-sm text-center py-24">Cargando la ficha…</p>}</Pagina>;

    const f = pj.ficha;
    const pendientes = f.elecciones.filter((e) => e.pendientes > 0);
    const visibles = PESTANAS.filter(([clave]) => clave !== 'conjuros' || f.conjuros.length || pj.spells.length);

    return (
        <Pagina ancho="max-w-3xl">
            <header className="flex items-center gap-4 border-b border-stone-800 pb-4">
                {pj.image
                    ? <img src={pj.image} className="w-16 h-16 rounded-full object-cover border border-stone-700" alt="" />
                    : <div className="w-16 h-16 shrink-0 rounded-full bg-stone-900 border border-stone-700 flex items-center justify-center text-xl font-bold text-stone-400">{pj.name[0]}</div>}
                <div className="min-w-0 flex-1">
                    <h1 className="text-xl font-bold text-stone-100 break-words">{pj.name}</h1>
                    <p className="text-stone-400 text-xs mt-0.5">{[nombreClases(pj), pj.subclass_name].filter(Boolean).join(' · ')}</p>
                    <p className="text-stone-500 text-xs">{[pj.subrace_name ?? pj.race?.name, pj.background?.name, pj.alignment].filter(Boolean).join(' · ')}</p>
                </div>
                {pj.level < 20 && <Link to={`/Personaje/${id}/subir-nivel`} className="shrink-0 px-3 py-2 border border-amber-700 text-amber-600 rounded-lg text-xs font-medium hover:bg-amber-700 hover:text-black transition-colors">Subir de nivel</Link>}
            </header>

            <Acciones pj={pj} pide={pide} envia={envia} ocupado={ocupado} onCompartido={(compartido) => setPj({ ...pj, compartido })}
                onIr={(ruta) => navigate(ruta)} />

            {error && <Aviso tono="error">{error}</Aviso>}
            {aviso && <Aviso>{aviso}</Aviso>}
            {pendientes.length > 0 && (
                <Aviso>Te quedan elecciones por hacer: {pendientes.map((e) => e.titulo).join(', ')}. <button type="button" className="underline" onClick={() => setPestana('rasgos')}>Elegir ahora</button></Aviso>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {Object.entries(f.caracteristicas).map(([siglas, c]) => (
                    <button key={siglas} type="button" onClick={() => tira(c.nombre, c.mod)} aria-label={`Tirar ${c.nombre}, ${conSigno(c.mod)}`} className={`${cajaCls} p-2 text-center hover:border-amber-700/60 transition-colors`}>
                        <p className="text-[10px] text-stone-500">{c.nombre}</p>
                        <p className="text-xl font-bold text-stone-100">{conSigno(c.mod)}</p>
                        <p className="text-xs text-stone-400">{c.valor}</p>
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 text-center">
                <Numero nombre="CA" valor={f.ca.total} titulo={f.ca.manual ? 'Puesta a mano' : f.ca.desglose.map((d) => `${d.nombre} ${conSigno(d.valor)}`).join('\n')} />
                <button type="button" onClick={() => tira('Iniciativa', f.iniciativa)}><Numero nombre="Iniciativa" valor={conSigno(f.iniciativa)} /></button>
                <Numero nombre="Velocidad" valor={`${f.velocidad} pies`} />
                <Numero nombre="Competencia" valor={conSigno(f.competencia)} />
                <button type="button" disabled={ocupado} aria-pressed={pj.inspiracion} onClick={() => guarda({ inspiracion: !pj.inspiracion })}><Numero nombre="Inspiración" valor={pj.inspiracion ? 'Sí' : 'No'} activo={pj.inspiracion} /></button>
            </div>
            {!f.ca.manual && <p className="text-xs text-stone-500 !mt-2">CA: {f.ca.desglose.filter((d) => d.valor).map((d) => `${d.nombre} ${d.valor}`).join(', ')}.</p>}

            <BarraVida pj={pj} guarda={guarda} descansa={descansa} ocupado={ocupado} />

            <div role="tablist" aria-label="Partes de la ficha" className="flex gap-1 overflow-x-auto border-b border-stone-800">
                {visibles.map(([clave, nombre]) => (
                    <button key={clave} role="tab" type="button" aria-selected={pestana === clave} onClick={() => setPestana(clave)}
                        className={`px-3 py-2 text-sm whitespace-nowrap border-b-2 transition-colors ${pestana === clave ? 'border-amber-600 text-amber-500' : 'border-transparent text-stone-400 hover:text-stone-200'}`}>
                        {nombre}
                    </button>
                ))}
            </div>

            <div role="tabpanel" className="pb-20">
                {pestana === 'combate' && <Combate pj={pj} tira={tira} tiraDanio={tiraDanio} guarda={guarda} ocupado={ocupado} />}
                {pestana === 'habilidades' && <Habilidades ficha={f} tira={tira} />}
                {pestana === 'conjuros' && <Conjuros pj={pj} pide={pide} tira={tira} ocupado={ocupado} />}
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
                                <summary className="text-xs text-stone-500 cursor-pointer">Cambiar lo que ya has elegido</summary>
                                <div className="space-y-5 pt-3"><Elecciones lista={f.elecciones.filter((e) => !e.pendientes)} disabled={ocupado} onElige={(clave, elegido) => pide('put', 'elecciones', { clave, elegido })} /></div>
                            </details>
                        )}
                    </div>
                )}
                {pestana === 'historia' && <Historia pj={pj} guarda={guarda} />}
            </div>

            <div className="fixed inset-x-0 bottom-0 bg-stone-950/95 border-t border-stone-800 z-10">
                <div className="max-w-3xl mx-auto px-4 py-2 flex items-center justify-between gap-3">
                    <p role="status" className="min-w-0 text-sm text-stone-400">
                        {tirada ? <>{tirada.nombre}: <b className={`text-lg ${tirada.critico ? 'text-emerald-400' : tirada.pifia ? 'text-red-400' : 'text-amber-500'}`}>{tirada.total}</b> <span className="text-xs">{tirada.detalle}{tirada.critico && ' · 20 natural'}{tirada.pifia && ' · 1 natural'}</span></> : 'Pulsa un número para tirar'}
                    </p>
                    <select aria-label="Cómo tiras el d20" value={modo} onChange={(e) => setModo(e.target.value)} className={`${selectCls} !w-auto shrink-0`}>
                        <option value="normal">Normal</option><option value="ventaja">Ventaja</option><option value="desventaja">Desventaja</option>
                    </select>
                </div>
            </div>
        </Pagina>
    );
}

function Numero({ nombre, valor, titulo, activo }) {
    return (
        <div title={titulo} className={`${cajaCls} py-2 h-full ${activo ? '!border-amber-700' : ''}`}>
            <p className="text-[10px] text-stone-500">{nombre}</p>
            <p className={`text-lg font-bold ${activo ? 'text-amber-500' : 'text-stone-100'}`}>{valor}</p>
        </div>
    );
}

function Acciones({ pj, pide, envia, ocupado, onCompartido, onIr }) {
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
        <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
                <Link to={`/Personaje/${pj.id}/editar`} className={`${botonCls} hover:border-amber-700`}>Editar</Link>
                <Link to={`/Personaje/${pj.id}/imprimir`} className={`${botonCls} hover:border-amber-700`}>PDF</Link>
                <button type="button" aria-expanded={abierto === 'compartir'} onClick={() => setAbierto(abierto === 'compartir' ? null : 'compartir')} className={botonCls}>Compartir</button>
                <button type="button" disabled={ocupado} onClick={duplica} className={botonCls}>Duplicar</button>
                <button type="button" aria-expanded={abierto === 'borrar'} onClick={() => setAbierto(abierto === 'borrar' ? null : 'borrar')} className={botonCls}>Eliminar</button>
            </div>
            {abierto === 'compartir' && (
                <div className={`${cajaCls} p-3 space-y-2 text-xs text-stone-400`}>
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
                <div className={`${cajaCls} p-3 space-y-2 text-xs text-stone-400`}>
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
