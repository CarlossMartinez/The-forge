import { useMemo, useState } from 'react';
import api from '../../api';
import { botonCls, cajaCls, conSigno, grimorioDe, inputCls, nivelDeConjuro, normaliza, primerError, resumenDeConjuro } from '../../utiles';
import { Aviso, BotonPunto, Cupo, Dato, Desplegable, Seccion } from '../ui';
import TiradaConjuro from './TiradaConjuro';

// Los que no hay que preparar
const LISTO = { siempre: 'siempre preparado', conocido: 'conocido', aparte: 'no cuenta para el límite' };

export default function Conjuros({ pj, pide, tira, tiraDados, ocupado }) {
    const [disponibles, setDisponibles] = useState(null);
    const [texto, setTexto] = useState('');
    const [error, setError] = useState('');
    const [soloListos, setSoloListos] = useState(false);
    const lanza = pj.ficha.conjuros;
    const prepara = lanza.some((c) => c.prepara);
    const varias = lanza.length > 1;
    const grimorio = grimorioDe(pj);
    const conCasillas = pj.ficha.grimorio.some((g) => g.tipo === 'preparable');
    const visibles = soloListos ? pj.spells.filter((s) => grimorio[s.id]?.listo) : pj.spells;
    const niveles = [...new Set(visibles.map((s) => s.level))].sort((a, b) => a - b);
    // Cada clase lleva su propia cuenta
    const cupos = lanza.flatMap((c) => {
        const siempre = pj.ficha.grimorio.filter((g) => g.tipo === 'siempre' && g.clase_id === c.clase_id).length;
        const de = varias ? ` (${c.clase})` : '';
        return [
            c.max_preparados > 0 && { clave: `p${c.clase_id}`, nombre: `Preparados${de}`, lleva: c.preparados, maximo: c.max_preparados, detalle: siempre > 0 && `y ${siempre} siempre preparados` },
            !c.prepara && c.nivel_maximo > 0 && { clave: `c${c.clase_id}`, nombre: `Conocidos${de}`, lleva: c.conocidos, maximo: c.max_conocidos },
        ].filter(Boolean);
    });
    const trucos = lanza.filter((c) => c.max_trucos > 0 || c.trucos > 0)
        .map((c) => `${c.trucos}${c.max_trucos === null ? '' : ` de ${c.max_trucos}`}${varias ? ` (${c.clase})` : ''}`).join(', ');
    const pasados = lanza.filter((c) => c.prepara && c.preparados > c.max_preparados);
    const sinSitio = lanza.filter((c) => c.prepara && c.max_preparados > 0 && c.preparados === c.max_preparados && pj.ficha.grimorio.some((g) => g.clase_id === c.clase_id && !g.listo));
    const deMas = [
        lanza.some((c) => c.max_trucos !== null && c.trucos > c.max_trucos) && 'trucos',
        lanza.some((c) => c.max_conocidos !== null && c.conocidos > c.max_conocidos) && 'conjuros conocidos',
    ].filter(Boolean).join(' y ');
    const tiradas = Object.fromEntries(pj.ficha.hechizos.map((h) => [h.id, h]));
    const mios = useMemo(() => new Set(pj.spells.map((s) => s.id)), [pj.spells]);
    const encontrados = (disponibles ?? []).filter((s) => !mios.has(s.id) && normaliza(s.name).includes(normaliza(texto)));

    async function abre() {
        setError('');
        try {
            setDisponibles((await api.get(`/characters/${pj.id}/conjuros-disponibles`)).data);
        } catch (e) {
            setError(primerError(e));
        }
    }

    return (
        <div className="space-y-5">
            {lanza.map((c) => (
                <div key={c.clase_id} className="grid grid-cols-3 gap-1.5">
                    <Dato nombre="CD de salvación" valor={c.cd} detalle={c.clase} />
                    <button type="button" onClick={() => tira(`Ataque de conjuro (${c.clase})`, c.ataque)} className="hover:opacity-80"><Dato nombre="Ataque" valor={conSigno(c.ataque)} detalle="Pulsa para tirar" /></button>
                    <Dato nombre="Característica" valor={c.caracteristica} detalle={pj.ficha.caracteristicas[c.caracteristica]?.nombre} />
                </div>
            ))}

            {pj.spell_slots.length > 0 && (
                <Seccion titulo="Espacios de conjuro">
                    <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-1.5">
                        {pj.spell_slots.map((s) => (
                            <div key={s.spell_level} className={`${cajaCls} px-3 py-2 flex items-center gap-2`}>
                                <span className="flex-1 text-sm text-stone-300">Nivel {s.spell_level}</span>
                                <BotonPunto etiqueta={`Gastar un espacio de nivel ${s.spell_level}`} disabled={s.used >= s.total || ocupado} onClick={() => pide('post', 'espacios', { nivel: s.spell_level, cambio: 1 })}>-</BotonPunto>
                                <span className="text-sm w-12 text-center">{s.total - s.used} / {s.total}</span>
                                <BotonPunto etiqueta={`Recuperar un espacio de nivel ${s.spell_level}`} disabled={s.used <= 0 || ocupado} onClick={() => pide('post', 'espacios', { nivel: s.spell_level, cambio: -1 })}>+</BotonPunto>
                            </div>
                        ))}
                    </div>
                </Seccion>
            )}

            {/* Los límites se ven mientras se baja por la lista */}
            {cupos.length > 0 && (
                <div className={`sticky top-14 max-md:top-[7.25rem] z-[5] bg-stone-950 py-2 grid gap-1.5 ${varias ? 'grid-cols-2' : ''}`}>
                    {cupos.map((c) => <Cupo key={c.clave} {...c} />)}
                </div>
            )}
            <div className="space-y-2 !mt-2">
                {trucos && <p className="text-xs max-md:text-sm text-stone-400">Trucos: {trucos}.</p>}
                {sinSitio.length > 0 && <p className="text-xs max-md:text-sm text-stone-400">Has llegado al máximo de {sinSitio.map((c) => c.clase).join(' y ')}. Quita un conjuro preparado para poner otro.</p>}
                {pasados.map((c) => <Aviso key={c.clase_id}>Tienes {c.preparados - c.max_preparados} {c.preparados - c.max_preparados === 1 ? 'conjuro preparado' : 'conjuros preparados'} de más con {c.clase}. Desmarca hasta quedarte en {c.max_preparados}.</Aviso>)}
                {deMas && <Aviso>Llevas más {deMas} de los que da tu clase. Es correcto si te los da un rasgo, una dote o un objeto; si no, quita los que sobren.</Aviso>}
                {lanza.filter((c) => c.nivel_maximo === 0).map((c) => <p key={c.clase_id} className="text-sm text-stone-400">{c.clase} todavía no lanza conjuros: empieza al subir de nivel.</p>)}
                {prepara && pj.spells.some((s) => s.level > 0) && (
                    <label className="flex items-center gap-2 w-fit min-h-9 max-md:min-h-11 text-sm text-stone-300 cursor-pointer">
                        <input type="checkbox" className="accent-amber-600 w-4 h-4 max-md:w-5 max-md:h-5" checked={soloListos} onChange={() => setSoloListos(!soloListos)} />Ver solo los que puedo lanzar
                    </label>
                )}
            </div>
            {pj.spells.length === 0 && <p className="text-sm text-stone-400">Todavía no tienes conjuros.</p>}
            {niveles.map((nivel) => (
                <Seccion key={nivel} titulo={nivel === 0 ? 'Trucos' : nivelDeConjuro(nivel)}>
                    {visibles.filter((s) => s.level === nivel).map((s) => {
                        const g = grimorio[s.id];
                        const suClase = lanza.find((c) => c.clase_id === g?.clase_id);
                        const lleno = !g?.listo && suClase?.preparados >= suClase?.max_preparados;
                        return (
                            <div key={s.id} className="flex items-start gap-2 max-md:gap-1">
                                {conCasillas && nivel > 0 && (g?.tipo === 'preparable' ? (
                                    <label title={lleno ? 'Quita antes otro conjuro preparado' : undefined} className={`flex items-center justify-center shrink-0 w-6 h-10 max-md:w-9 max-md:h-12 max-md:-ml-2 ${lleno ? 'opacity-40' : 'cursor-pointer'}`}>
                                        <input type="checkbox" className="accent-amber-600 w-4 h-4 max-md:w-6 max-md:h-6" aria-label={`${s.name} preparado`} checked={g.listo} disabled={ocupado || lleno}
                                            onChange={() => pide('put', `conjuros/${s.id}`, { preparado: !g.listo })} />
                                    </label>
                                ) : <span aria-hidden="true" title={LISTO[g?.tipo]} className="flex items-center justify-center shrink-0 w-6 h-10 max-md:w-9 max-md:h-12 max-md:-ml-2 text-amber-600">✓</span>)}
                                <div className="flex-1 min-w-0">
                                    <Desplegable titulo={s.name} detalle={[s.school, varias && suClase?.clase, conCasillas && nivel > 0 && LISTO[g?.tipo]].filter(Boolean).join(' · ')}
                                        pie={tiradas[s.id] && <TiradaConjuro nombre={s.name} tirada={tiradas[s.id]} tira={tira} tiraDados={tiraDados} />}>
                                        <p className="text-stone-500">{s.casting_time} · {s.range} · {s.components} · {s.duration}</p>
                                        <p className="mt-1">{s.description}</p>
                                        <button type="button" disabled={ocupado} onClick={() => pide('delete', `conjuros/${s.id}`)} className={`${botonCls} mt-2 text-red-300`}>Quitar de la ficha</button>
                                    </Desplegable>
                                </div>
                            </div>
                        );
                    })}
                </Seccion>
            ))}

            {error && <Aviso tono="error">{error}</Aviso>}
            {!disponibles ? <button type="button" onClick={abre} className={botonCls}>Añadir conjuros</button> : (
                <Seccion titulo="Añadir conjuros" extra={<button type="button" onClick={() => setDisponibles(null)} className="text-xs max-md:text-sm max-md:min-h-11 max-md:px-2 text-stone-400">Cerrar</button>}>
                    <input type="search" aria-label="Buscar un conjuro" placeholder="Buscar un conjuro" value={texto} onChange={(e) => setTexto(e.target.value)} className={inputCls} />
                    <ul className={`${cajaCls} divide-y divide-stone-800 max-h-80 max-md:max-h-[60dvh] overflow-y-auto`}>
                        {encontrados.map((s) => (
                            <li key={s.id} className="flex items-start justify-between gap-3 px-3 py-2">
                                <span className="text-sm text-stone-200">{s.name} <span className="text-xs text-stone-500">{[nivelDeConjuro(s.level), s.school, resumenDeConjuro(s.datos)].filter(Boolean).join(' · ')}</span>
                                    <span className="text-xs text-stone-500 line-clamp-2">{s.description}</span></span>
                                <button type="button" disabled={ocupado} aria-label={`Añadir ${s.name}`} onClick={() => pide('post', 'conjuros', { spell_id: s.id })} className={botonCls}>Añadir</button>
                            </li>
                        ))}
                        {encontrados.length === 0 && <li className="px-3 py-2 text-xs text-stone-500">Ningún conjuro de tus clases y de tu nivel coincide.</li>}
                    </ul>
                </Seccion>
            )}
        </div>
    );
}
