import { useMemo, useState } from 'react';
import api from '../../api';
import { botonCls, cajaCls, conSigno, inputCls, nivelDeConjuro, normaliza, primerError } from '../../utiles';
import { Aviso, BotonPunto, Dato, Desplegable, Seccion } from '../ui';

export default function Conjuros({ pj, pide, tira, ocupado }) {
    const [disponibles, setDisponibles] = useState(null);
    const [texto, setTexto] = useState('');
    const [error, setError] = useState('');
    const lanza = pj.ficha.conjuros;
    const prepara = lanza.some((c) => c.prepara);
    const maximo = lanza.reduce((t, c) => t + (c.max_preparados ?? 0), 0);
    const preparados = pj.spells.filter((s) => s.level > 0 && s.is_prepared).length;
    const niveles = [...new Set(pj.spells.map((s) => s.level))].sort((a, b) => a - b);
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

            {prepara && <p className={`text-sm ${preparados > maximo ? 'text-orange-400' : 'text-stone-400'}`}>Preparados: {preparados} de {maximo}.</p>}
            {niveles.length === 0 && <p className="text-sm text-stone-400">Todavía no tienes conjuros.</p>}
            {niveles.map((nivel) => (
                <Seccion key={nivel} titulo={nivel === 0 ? 'Trucos' : nivelDeConjuro(nivel)}>
                    {pj.spells.filter((s) => s.level === nivel).map((s) => (
                        <div key={s.id} className="flex items-start gap-2">
                            {prepara && nivel > 0 && (
                                <input type="checkbox" className="accent-amber-600 w-4 h-4 mt-3" aria-label={`${s.name} preparado`} checked={s.is_prepared} disabled={ocupado}
                                    onChange={() => pide('put', `conjuros/${s.id}`, { preparado: !s.is_prepared })} />
                            )}
                            <div className="flex-1 min-w-0">
                                <Desplegable titulo={s.name} detalle={s.school}>
                                    <p className="text-stone-500">{s.casting_time} · {s.range} · {s.components} · {s.duration}</p>
                                    <p className="mt-1">{s.description}</p>
                                    <button type="button" disabled={ocupado} onClick={() => pide('delete', `conjuros/${s.id}`)} className="mt-2 text-red-400 underline">Quitar de la ficha</button>
                                </Desplegable>
                            </div>
                        </div>
                    ))}
                </Seccion>
            ))}

            {error && <Aviso tono="error">{error}</Aviso>}
            {!disponibles ? <button type="button" onClick={abre} className={botonCls}>Añadir conjuros</button> : (
                <Seccion titulo="Añadir conjuros" extra={<button type="button" onClick={() => setDisponibles(null)} className="text-xs text-stone-500">Cerrar</button>}>
                    <input type="search" aria-label="Buscar un conjuro" placeholder="Buscar un conjuro" value={texto} onChange={(e) => setTexto(e.target.value)} className={inputCls} />
                    <ul className={`${cajaCls} divide-y divide-stone-800 max-h-80 overflow-y-auto`}>
                        {encontrados.map((s) => (
                            <li key={s.id} className="flex items-start justify-between gap-3 px-3 py-2">
                                <span className="text-sm text-stone-200">{s.name} <span className="text-xs text-stone-500">{nivelDeConjuro(s.level)} · {s.school}</span>
                                    <span className="block text-xs text-stone-500 line-clamp-2">{s.description}</span></span>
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
