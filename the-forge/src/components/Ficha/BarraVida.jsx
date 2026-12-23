import { useState } from 'react';
import { botonCls, cajaCls, inputCls, selectCls } from '../../utiles';
import { Aviso, BotonPunto, Seccion } from '../ui';

const ESTADOS = [
    'Agarrado', 'Apresado', 'Asustado', 'Aturdido', 'Cegado', 'Derribado', 'Ensordecido', 'Envenenado',
    'Hechizado', 'Incapacitado', 'Inconsciente', 'Invisible', 'Paralizado', 'Petrificado',
];
const AGOTAMIENTO = [
    '', 'desventaja en pruebas de característica', 'velocidad a la mitad', 'desventaja en ataques y salvaciones',
    'máximo de PG a la mitad', 'velocidad 0', 'muerte',
];

export default function BarraVida({ pj, guarda, descansa, ocupado }) {
    const [cantidad, setCantidad] = useState('');
    const [descanso, setDescanso] = useState(null);
    const [largo, setLargo] = useState(false);
    const maximo = pj.ficha.hp_max;
    const n = Math.max(0, Math.floor(Number(cantidad) || 0));
    const { lista, agotamiento } = pj.estados;
    const muerte = pj.salvaciones_muerte;

    function aplica(campos) {
        setCantidad('');
        guarda(campos);
    }

    function dania() {
        // Los temporales se gastan antes
        const absorbe = Math.min(pj.hp_temp ?? 0, n);
        aplica({ hp_temp: (pj.hp_temp ?? 0) - absorbe, hp_current: Math.max(0, pj.hp_current - (n - absorbe)) });
    }

    function cura() {
        const vida = Math.min(maximo, pj.hp_current + n);
        aplica({ hp_current: Math.max(pj.hp_current, vida), ...(vida > 0 ? { salvaciones_muerte: { exitos: 0, fallos: 0 } } : {}) });
    }

    async function descansaCorto() {
        await descansa({ tipo: 'corto', dados: descanso });
        setDescanso(null);
    }

    const porcentaje = Math.min(100, (pj.hp_current / maximo) * 100);

    return (
        <Seccion titulo="Puntos de golpe">
            <div className={`${cajaCls} p-3 space-y-3`}>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <p>
                        <span className={`text-3xl font-bold ${pj.hp_current === 0 ? 'text-peligro' : porcentaje <= 30 ? 'text-alerta' : 'text-titulo'}`}>{pj.hp_current}</span>
                        <span className="text-tenue"> / {maximo}</span>
                        {pj.hp_temp > 0 && <span className="text-magia text-sm ml-2">+{pj.hp_temp} temporales</span>}
                    </p>
                    <div className="flex gap-1.5 max-md:w-full max-md:order-last max-md:*:flex-1">
                        <button type="button" disabled={ocupado} aria-expanded={Boolean(descanso)} onClick={() => { setDescanso(descanso ? null : {}); setLargo(false); }} className={botonCls}>Descanso corto</button>
                        <button type="button" disabled={ocupado} aria-expanded={largo} onClick={() => { setLargo(!largo); setDescanso(null); }} className={botonCls}>Descanso largo</button>
                    </div>
                </div>
                <div className="h-1.5 max-md:h-2.5 rounded bg-realce overflow-hidden"><div className={`h-full ${porcentaje <= 30 ? 'bg-peligro-solido' : 'bg-exito-solido'}`} style={{ width: `${porcentaje}%` }} /></div>
                <div className="grid grid-cols-3 md:grid-cols-4 gap-1.5">
                    <input type="number" min={0} inputMode="numeric" aria-label="Cantidad de puntos de golpe" placeholder="0" value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={`${inputCls} max-md:col-span-3 max-md:text-center max-md:!text-xl`} />
                    <button type="button" disabled={!n || ocupado} onClick={dania} className={botonCls}>Daño</button>
                    <button type="button" disabled={!n || ocupado} onClick={cura} className={botonCls}>Curar</button>
                    {/* Los temporales no se suman: vale el mayor */}
                    <button type="button" disabled={!n || ocupado} onClick={() => aplica({ hp_temp: Math.max(n, pj.hp_temp ?? 0) })} className={botonCls}>Temporales</button>
                </div>

                {largo && (
                    <div className="border-t border-borde pt-3 space-y-2">
                        <p className="text-xs max-md:text-sm text-suave">Recuperas todos los puntos de golpe, los espacios de conjuro y los recursos, y la mitad de los dados de golpe. No se puede deshacer.</p>
                        <div className="flex gap-1.5">
                            <button type="button" disabled={ocupado} onClick={() => { setLargo(false); descansa({ tipo: 'largo' }); }} className={botonCls}>Hacer el descanso largo</button>
                            <button type="button" onClick={() => setLargo(false)} className={botonCls}>Cancelar</button>
                        </div>
                    </div>
                )}

                {descanso && (
                    <div className="border-t border-borde pt-3 space-y-2">
                        <p className="text-xs text-suave">Dados de golpe que gastas para curarte:</p>
                        {pj.ficha.dados_golpe.map((d) => {
                            const quedan = d.total - d.gastados;
                            const uso = descanso[d.id] ?? 0;
                            return (
                                <div key={d.id} className="flex items-center gap-3 text-sm">
                                    <span className="flex-1 text-texto">{d.clase}: d{d.dado}, quedan {quedan} de {d.total}</span>
                                    <BotonPunto etiqueta={`Un dado menos de ${d.clase}`} disabled={!uso} onClick={() => setDescanso({ ...descanso, [d.id]: uso - 1 })}>-</BotonPunto>
                                    <span className="w-4 text-center">{uso}</span>
                                    <BotonPunto etiqueta={`Un dado más de ${d.clase}`} disabled={uso >= quedan} onClick={() => setDescanso({ ...descanso, [d.id]: uso + 1 })}>+</BotonPunto>
                                </div>
                            );
                        })}
                        <button type="button" disabled={ocupado} onClick={descansaCorto} className={botonCls}>Descansar</button>
                    </div>
                )}

                {pj.hp_current === 0 && (
                    <div className="border-t border-borde pt-3 space-y-2">
                        <p className="text-xs text-suave">Salvaciones contra muerte</p>
                        {[['exitos', 'Éxitos', 'accent-exito-solido'], ['fallos', 'Fallos', 'accent-peligro-solido']].map(([clave, nombre, color]) => (
                            <div key={clave} className="flex items-center gap-3 text-sm text-texto">
                                <span className="w-16">{nombre}</span>
                                {[1, 2, 3].map((i) => (
                                    <input key={i} type="checkbox" aria-label={`${nombre} ${i}`} className={`w-5 h-5 max-md:w-8 max-md:h-8 ${color}`} checked={muerte[clave] >= i} disabled={ocupado}
                                        onChange={() => guarda({ salvaciones_muerte: { ...muerte, [clave]: muerte[clave] >= i ? i - 1 : i } })} />
                                ))}
                            </div>
                        ))}
                        {muerte.exitos >= 3 && <Aviso>Estás estable.</Aviso>}
                        {muerte.fallos >= 3 && <Aviso tono="error">El personaje ha muerto.</Aviso>}
                    </div>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
                {lista.map((e) => (
                    <button key={e} type="button" disabled={ocupado} aria-label={`Quitar ${e}`} onClick={() => guarda({ estados: { lista: lista.filter((x) => x !== e), agotamiento } })}
                        className="px-2.5 py-1 max-md:min-h-11 max-md:text-sm rounded border border-peligro-borde bg-peligro-fondo text-peligro text-xs">{e} <span aria-hidden="true">✕</span></button>
                ))}
                <select aria-label="Añadir un estado" value="" disabled={ocupado} onChange={(e) => guarda({ estados: { lista: [...lista, e.target.value], agotamiento } })} className={`${selectCls} !w-auto max-md:flex-1 md:!py-1 md:!text-xs`}>
                    <option value="">Añadir estado</option>
                    {ESTADOS.filter((e) => !lista.includes(e)).map((e) => <option key={e}>{e}</option>)}
                </select>
                <select aria-label="Agotamiento" value={agotamiento} disabled={ocupado} onChange={(e) => guarda({ estados: { lista, agotamiento: Number(e.target.value) } })} className={`${selectCls} !w-auto max-md:flex-1 md:!py-1 md:!text-xs`}>
                    {AGOTAMIENTO.map((_, i) => <option key={i} value={i}>{i ? `Agotamiento ${i}` : 'Sin agotamiento'}</option>)}
                </select>
            </div>
            {agotamiento > 0 && <p className="text-xs text-tenue">Agotamiento {agotamiento}: {AGOTAMIENTO.slice(1, agotamiento + 1).join(', ')}.</p>}
        </Seccion>
    );
}
