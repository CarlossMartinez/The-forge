import { cajaCls, conBono, conSigno, nivelDeConjuro } from '../../utiles';
import { BotonPunto, BotonTirada, Seccion } from '../ui';
import TiradaConjuro from './TiradaConjuro';

export default function Combate({ pj, tira, tiraDados, guarda, ocupado }) {
    const { ataques, recursos, hechizos } = pj.ficha;
    const prepara = pj.ficha.conjuros.some((c) => c.prepara);
    // Los que puede lanzar ya y tienen algo que tirar
    const conjuros = pj.spells
        .filter((s) => s.level === 0 || s.is_prepared || !prepara)
        .map((s) => ({ ...s, tirada: hechizos.find((h) => h.id === s.id) }))
        .filter(({ tirada: t }) => t && (t.ataque || t.opciones.some((o) => o.dano || o.cura)))
        .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));

    function gasta(recurso, cambio) {
        guarda({ recursos_gastados: Object.fromEntries(recursos.map((r) => [r.nombre, r.gastados + (r.nombre === recurso.nombre ? cambio : 0)])) });
    }

    return (
        <div className="space-y-5">
            <Seccion titulo="Ataques">
                {ataques.map((a) => (
                    <div key={a.nombre} className={`${cajaCls} px-3 py-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2`}>
                        <div className="min-w-0">
                            <p className="text-sm text-stone-200 font-medium">{a.nombre}{!a.equipada && <span className="text-stone-500 text-xs font-normal"> · guardada</span>}</p>
                            <p className="text-xs text-stone-500">{[a.tipo, a.alcance, ...a.propiedades, !a.competente && 'sin competencia'].filter(Boolean).join(' · ')}</p>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                            <BotonTirada nombre="Atacar" valor={conSigno(a.ataque)} etiqueta={`Atacar con ${a.nombre}, ${conSigno(a.ataque)}`} onClick={() => tira(a.nombre, a.ataque)} />
                            {[a.dano, a.dano_versatil].filter(Boolean).map((d) => (
                                <BotonTirada key={d} nombre={d === a.dano ? 'Daño' : 'A dos manos'} valor={conBono(d, a.dano_bono)} etiqueta={`Daño de ${a.nombre}, ${conBono(d, a.dano_bono)}`}
                                    onClick={() => tiraDados({ nombre: `Daño de ${a.nombre}`, origen: a.nombre, partes: [[conBono(d, a.dano_bono), a.tipo]] })} />
                            ))}
                        </div>
                    </div>
                ))}
            </Seccion>

            {conjuros.length > 0 && (
                <Seccion titulo="Conjuros">
                    {conjuros.map((s) => (
                        <div key={s.id} className={`${cajaCls} px-3 py-2 space-y-2`}>
                            <p className="text-sm text-stone-200 font-medium">{s.name} <span className="text-stone-500 text-xs font-normal">{nivelDeConjuro(s.level)}</span></p>
                            <TiradaConjuro nombre={s.name} tirada={s.tirada} tira={tira} tiraDados={tiraDados} />
                        </div>
                    ))}
                </Seccion>
            )}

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
