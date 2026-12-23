import { cajaCls, conBono, conSigno } from '../../utiles';
import { BotonPunto, Seccion } from '../ui';

const tiradaCls = 'px-2.5 py-1.5 rounded border border-stone-700 hover:border-amber-700 text-amber-500 text-sm font-medium transition-colors';

export default function Combate({ pj, tira, tiraDanio, guarda, ocupado }) {
    const { ataques, recursos } = pj.ficha;

    function gasta(recurso, cambio) {
        guarda({ recursos_gastados: Object.fromEntries(recursos.map((r) => [r.nombre, r.gastados + (r.nombre === recurso.nombre ? cambio : 0)])) });
    }

    return (
        <div className="space-y-5">
            <Seccion titulo="Ataques">
                {ataques.map((a) => (
                    <div key={a.nombre} className={`${cajaCls} px-3 py-2 flex items-center justify-between gap-3`}>
                        <div className="min-w-0">
                            <p className="text-sm text-stone-200 font-medium">{a.nombre}{!a.equipada && <span className="text-stone-500 text-xs font-normal"> · guardada</span>}</p>
                            <p className="text-xs text-stone-500">{[a.tipo, a.alcance, ...a.propiedades, !a.competente && 'sin competencia'].filter(Boolean).join(' · ')}</p>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                            <button type="button" className={tiradaCls} aria-label={`Atacar con ${a.nombre}`} onClick={() => tira(a.nombre, a.ataque)}>{conSigno(a.ataque)}</button>
                            {[a.dano, a.dano_versatil].filter(Boolean).map((d) => (
                                <button key={d} type="button" className={tiradaCls} aria-label={`Daño de ${a.nombre}, ${d}`} onClick={() => tiraDanio(`Daño de ${a.nombre}`, d, a.dano_bono)}>
                                    {conBono(d, a.dano_bono)}
                                </button>
                            ))}
                        </div>
                    </div>
                ))}
            </Seccion>

            {recursos.length > 0 && (
                <Seccion titulo="Recursos">
                    {recursos.map((r) => {
                        const quedan = r.total - r.gastados;
                        return (
                            <div key={r.nombre} className={`${cajaCls} px-3 py-2 flex items-center gap-3`}>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm text-stone-200">{r.nombre}{r.nivel_conjuro && ` (nivel ${r.nivel_conjuro})`}</p>
                                    <p className="text-xs text-stone-500">Se recupera con un descanso {r.recupera}</p>
                                </div>
                                <BotonPunto etiqueta={`Gastar ${r.nombre}`} disabled={quedan <= 0 || ocupado} onClick={() => gasta(r, 1)}>-</BotonPunto>
                                <span className="text-sm text-stone-100 min-w-12 text-center">{r.total >= 99 ? 'Sin límite' : `${quedan} / ${r.total}`}</span>
                                <BotonPunto etiqueta={`Recuperar ${r.nombre}`} disabled={r.gastados <= 0 || ocupado} onClick={() => gasta(r, -1)}>+</BotonPunto>
                            </div>
                        );
                    })}
                </Seccion>
            )}

            {Object.keys(pj.escalas ?? {}).length > 0 && (
                <Seccion titulo="Según tu nivel">
                    <div className="flex flex-wrap gap-1.5">
                        {Object.entries(pj.escalas).map(([k, v]) => (
                            <span key={k} className={`${cajaCls} px-2.5 py-1 text-xs`}><span className="text-stone-500">{k} </span><span className="text-stone-100">{v}</span></span>
                        ))}
                    </div>
                </Seccion>
            )}
        </div>
    );
}
