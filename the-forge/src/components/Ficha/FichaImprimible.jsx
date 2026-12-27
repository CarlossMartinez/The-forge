import { PoderImprimible } from '../../dragonball/Poder';
import { terminosDe } from '../../terminos';
import { conBono, conSigno, grimorioDe, nivelDeConjuro, nombreClases } from '../../utiles';

/**
 * La ficha entera en papel: sirve para guardarla en PDF y para enseñarla por enlace. No tiene nada que pulsar.
 */
export default function FichaImprimible({ pj }) {
    const f = pj.ficha;
    const { monedas, detalles } = terminosDe(pj.apartado);
    const dinero = monedas.filter(([c]) => pj.monedas[c]).map(([c, nombre]) => `${pj.monedas[c]} ${nombre.toLowerCase()}`).join(', ');
    const elegidas = f.elecciones.filter((e) => e.que === 'opcion' && e.elegido.length);
    const niveles = [...new Set(pj.spells.map((s) => s.level))].sort((a, b) => a - b);
    const hechizos = f.hechizos.map((h) => ({ ...h, nombre: pj.spells.find((s) => s.id === h.id)?.name })).filter((h) => h.ataque || h.opciones[0].dano);
    const grimorio = grimorioDe(pj);
    const preparado = ({ id }) => grimorio[id]?.tipo === 'siempre' || (grimorio[id]?.tipo === 'preparable' && grimorio[id].listo);

    return (
        <article className="bg-white text-black text-[11px] max-sm:text-[13px] print:!text-[11px] leading-snug max-w-[190mm] mx-auto p-5 print:p-0 space-y-3">
            <header className="flex justify-between gap-4 border-b-2 border-black pb-2">
                <div>
                    <h1 className="text-2xl font-bold">{pj.name}</h1>
                    <p>{nombreClases(pj)}{pj.subclass_name && ` (${pj.subclass_name})`}</p>
                    <p>{[pj.race?.name, pj.subrace_name, pj.background?.name, pj.alignment].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="text-right"><p>Nivel {pj.level}</p><p>{pj.experience ?? 0} PX</p><p>Competencia {conSigno(f.competencia)}</p></div>
            </header>

            <div className="grid grid-cols-3 sm:grid-cols-6 print:grid-cols-6 gap-1.5 text-center">
                {Object.entries(f.caracteristicas).map(([s, c]) => <Caja key={s} nombre={c.nombre} valor={conSigno(c.mod)} detalle={c.valor} />)}
                <Caja nombre="Clase de armadura" valor={f.ca.total} />
                <Caja nombre="Puntos de golpe" valor={`${pj.hp_current} / ${f.hp_max}`} detalle={pj.hp_temp ? `+${pj.hp_temp} temporales` : null} />
                <Caja nombre="Iniciativa" valor={conSigno(f.iniciativa)} />
                <Caja nombre="Velocidad" valor={`${f.velocidad} pies`} />
                <Caja nombre="Percepción pasiva" valor={f.percepcion_pasiva} />
                <Caja nombre="Dados de golpe" valor={f.dados_golpe.map((d) => `${d.total}d${d.dado}`).join(' + ')} />
            </div>

            <div className="grid sm:grid-cols-2 print:grid-cols-2 gap-4">
                <div className="space-y-3">
                    <Bloque titulo="Salvaciones"><Lista filas={Object.values(f.salvaciones).map((s) => [s.nombre, s.competente ? 1 : 0, s.bono])} /></Bloque>
                    <Bloque titulo="Habilidades"><Lista filas={Object.values(f.habilidades).map((h) => [h.nombre, h.grado, h.bono])} /></Bloque>
                </div>
                <div className="space-y-3">
                    <Bloque titulo="Ataques">
                        <table className="w-full"><tbody>
                            {f.ataques.map((a) => <tr key={a.nombre}><td className="pr-2">{a.nombre}</td><td className="pr-2">{conSigno(a.ataque)}</td><td>{conBono(a.dano, a.dano_bono)} {a.tipo}</td></tr>)}
                            {hechizos.map((h) => <tr key={h.id}><td className="pr-2">{h.nombre}</td><td className="pr-2">{h.ataque ? conSigno(h.bono) : h.cd ? `CD ${h.cd}` : ''}</td><td>{danoDe(h)}</td></tr>)}
                        </tbody></table>
                    </Bloque>
                    {f.recursos.length > 0 && <Bloque titulo="Recursos">{f.recursos.map((r) => <p key={r.nombre}>{r.nombre}: {r.total >= 99 ? 'sin límite' : `${r.total} por descanso ${r.recupera}`}</p>)}</Bloque>}
                    <Texto titulo="Competencias" valor={f.competencias.join(', ')} />
                    <Texto titulo="Idiomas" valor={f.idiomas.join(', ')} />
                    <Texto titulo="Sentidos y resistencias" valor={[...f.sentidos, ...f.resistencias].join(', ')} />
                    <Bloque titulo="Equipo">
                        <p>{pj.items.map((o) => `${o.name}${o.quantity > 1 ? ` ×${o.quantity}` : ''}`).join(', ') || 'Nada'}</p>
                        {dinero && <p className="mt-1">Dinero: {dinero}</p>}
                    </Bloque>
                </div>
            </div>

            <PoderImprimible pj={pj} />

            {pj.spells.length > 0 && (
                <Bloque titulo="Conjuros">
                    <p>{f.conjuros.map((c) => `${c.clase}: CD ${c.cd}, ataque ${conSigno(c.ataque)}${c.max_preparados ? `, ${c.preparados} de ${c.max_preparados} preparados` : ''}`).join(' · ')}</p>
                    {pj.spell_slots.length > 0 && <p>Espacios: {pj.spell_slots.map((s) => `nivel ${s.spell_level}: ${s.total}`).join(', ')}</p>}
                    {niveles.map((n) => (
                        <p key={n}><b>{n === 0 ? 'Trucos' : nivelDeConjuro(n)}:</b> {pj.spells.filter((s) => s.level === n).map((s) => `${s.name}${preparado(s) ? ' (preparado)' : ''}`).join(', ')}</p>
                    ))}
                </Bloque>
            )}

            <Bloque titulo="Rasgos y dotes">
                <div className="sm:columns-2 print:columns-2 gap-4 space-y-1.5">
                    {elegidas.map((e) => <p key={e.clave}><b>{e.titulo}:</b> {e.elegido.join(', ')}</p>)}
                    {[...pj.passives, ...pj.feats].map((r) => <p key={`${r.id}-${r.name}`} className="break-inside-avoid"><b>{r.name}.</b> {r.description}</p>)}
                </div>
            </Bloque>
            {detalles.map(([clave, nombre]) => <Texto key={clave} titulo={nombre} valor={pj.detalles[clave]} />)}
        </article>
    );
}

// Con el espacio más bajo: lo que gana con uno mayor está en su descripción
function danoDe({ opciones: [o], tipo_dano, tipo_dano2 }) {
    const dano = [[o.dano, tipo_dano], [o.dano2, tipo_dano2]].filter(([d]) => d).map((p) => p.filter(Boolean).join(' ')).join(' + ');
    return o.rayos > 1 && dano ? `${o.rayos} × ${dano}` : dano;
}

function Caja({ nombre, valor, detalle }) {
    return <div className="border border-black rounded p-1"><p className="text-[9px]">{nombre}</p><p className="text-base font-bold">{valor}</p>{detalle != null && <p>{detalle}</p>}</div>;
}

function Bloque({ titulo, children }) {
    return <section><h2 className="font-bold text-xs border-b border-black mb-1">{titulo}</h2>{children}</section>;
}

function Texto({ titulo, valor }) {
    return valor ? <Bloque titulo={titulo}><p className="whitespace-pre-line">{valor}</p></Bloque> : null;
}

function Lista({ filas }) {
    return (
        <ul className="grid grid-cols-2 gap-x-3">
            {filas.map(([nombre, grado, bono]) => <li key={nombre} className="flex justify-between"><span>{['○', '●', '◆'][grado]} {nombre}</span><span>{conSigno(bono)}</span></li>)}
        </ul>
    );
}
