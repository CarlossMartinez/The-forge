import { useState } from 'react';
import { Aviso, BotonPunto, Campo, Cupo, Dato, Desplegable, Opcion, Seccion } from '../components/ui';
import { botonCls, botonPrincipalCls, cajaCls, inputCls, nivelDeConjuro, nombreDeCaracteristica, normaliza, primerError, selectCls, tiraDado } from '../utiles';
import { cargaManual } from './manual';

const numero = (n) => n.toLocaleString('es-ES');
const MAXIMO = 40;

/**
 * La pestaña que solo tienen los personajes de Dragon Ball: Puntos de Batalla (PB), artes y transformaciones.
 */
export default function Poder({ pj, pide, tira, tiraDados, ocupado }) {
    const [resultado, setResultado] = useState(null);
    const [editaNivel, setEditaNivel] = useState(false);
    const p = pj.poder;
    const cambia = async (accion, datos) => {
        const res = await pide('put', 'poder', { accion, ...datos });
        if (res) setResultado(res.estres ?? null);
        return res;
    };

    // El arte aporta su dado y el d20 se tira como cualquier otra prueba
    function prueba(arte) {
        const dado = tiraDado(arte.caras);
        tira(`Prueba de ${arte.name} (d${arte.caras}: ${dado})`, dado);
    }
    async function impulsa(arte) {
        if (await cambia('gasta', { puntos: arte.coste })) tiraDados({ nombre: `Impulso de ${arte.name}`, partes: [[`1d${arte.caras}`]] });
    }

    return (
        <div className="space-y-5">
            <Seccion titulo="Puntos de Batalla">
                <div className={`${cajaCls} px-3 py-2 flex items-center gap-2`}>
                    <BotonPunto etiqueta="Gastar un Punto de Batalla" disabled={ocupado || p.quedan <= 0} onClick={() => cambia('gasta', { puntos: 1 })}>-</BotonPunto>
                    <p className="flex-1 text-center"><b className="text-2xl text-titulo">{p.quedan}</b> <span className="text-sm text-tenue">de {p.maximo}</span></p>
                    <BotonPunto etiqueta="Recuperar un Punto de Batalla" disabled={ocupado || p.gastados <= 0} onClick={() => cambia('gasta', { puntos: -1 })}>+</BotonPunto>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                    <button type="button" aria-label={`Cambiar el nivel de poder, ${numero(p.nivel_de_poder)}`} aria-expanded={editaNivel} onClick={() => setEditaNivel(!editaNivel)} className="min-w-0 break-words hover:opacity-80">
                        <Dato nombre="Nivel de poder" valor={numero(p.nivel_de_poder)} detalle={p.nivel_manual !== null ? 'puesto a mano' : p.multiplicador > 1 ? `×${numero(p.multiplicador)} · cambiar` : 'cambiar'} />
                    </button>
                    <Dato nombre="Vuelo" valor={p.vuelo ? `${p.vuelo} pies` : 'No'} detalle={!p.vuelo && 'desde 10 PB'} />
                    <Dato nombre="Detectas" valor={`${p.detectar} pies`} />
                </div>
                {editaNivel && <NivelAMano p={p} ocupado={ocupado} onGuarda={async (valor) => { if (await cambia('nivel', { valor })) setEditaNivel(false); }} />}
                <div className="flex items-center gap-2 text-sm text-suave">
                    <span className="flex-1">De entrenamiento, {p.pb}. Del arte de Energía, {p.extra}.</span>
                    <BotonPunto etiqueta="Quitar un punto de entrenamiento" disabled={ocupado || p.pb <= 1} onClick={() => cambia('entrena', { puntos: -1 })}>-</BotonPunto>
                    <BotonPunto etiqueta="Añadir un punto de entrenamiento" disabled={ocupado} onClick={() => cambia('entrena', { puntos: 1 })}>+</BotonPunto>
                </div>
            </Seccion>

            {resultado && (
                <Aviso>
                    Prueba de estrés de {resultado.nombre}: {resultado.tiradas.map(([d, a]) => `${d} + ${a}`).join(' y ')}{resultado.tiradas.length > 1 && ', y vale la menor'}. Sacas {resultado.total} contra CD {resultado.cd}. {resultado.superada
                        ? 'La superas.' : `Fallas y sufres ${resultado.agotamiento === 1 ? 'un nivel' : `${resultado.agotamiento} niveles`} de agotamiento, ya apuntado en Combate.`}
                </Aviso>
            )}

            {p.activas.map((t) => (
                <div key={t.id} className={`${cajaCls} !border-acento-borde p-3 flex items-center gap-3`}>
                    <p className="flex-1 min-w-0 text-sm text-texto"><b className="text-acento">{t.name}</b><span className="block text-xs text-suave">{t.duracion}</span></p>
                    <button type="button" disabled={ocupado} onClick={() => cambia('termina', { id: t.id })} className={botonCls}>Terminar y tirar estrés</button>
                </div>
            ))}

            <Seccion titulo="Artes">
                {p.artes.map((a) => (
                    <Desplegable key={a.name} titulo={a.name} detalle={`rango ${a.rango} · d${a.caras}`}
                        pie={(
                            <div className="grid grid-cols-2 gap-1.5">
                                <button type="button" onClick={() => prueba(a)} className={botonCls}>Prueba</button>
                                <button type="button" disabled={ocupado || p.quedan < a.coste} onClick={() => impulsa(a)} className={botonCls}>Impulso ({a.coste} PB)</button>
                            </div>
                        )}>
                        <p>{a.description}</p>
                        <p className="mt-1">{a.impulso}.</p>
                        <div className="flex items-center gap-2 mt-2">
                            <span className="flex-1">El rango sube solo con el nivel. Cámbialo si tu DM te da otro.</span>
                            <BotonPunto etiqueta={`Bajar el rango de ${a.name}`} disabled={ocupado || !a.baja} onClick={() => cambia('arte', { arte: a.name, cambio: -1 })}>-</BotonPunto>
                            <BotonPunto etiqueta={`Subir el rango de ${a.name}`} disabled={ocupado || !a.sube} onClick={() => cambia('arte', { arte: a.name, cambio: 1 })}>+</BotonPunto>
                        </div>
                    </Desplegable>
                ))}
            </Seccion>

            <Alma p={p} cambia={cambia} ocupado={ocupado} />

            <Seccion titulo="Transformaciones">
                {p.transformaciones.map((t) => <Transformacion key={t.id} t={t} p={p} cambia={cambia} ocupado={ocupado} />)}
                <Desplegable titulo="Cómo funcionan">{p.reglas.join('\n\n')}</Desplegable>
            </Seccion>

            <Seccion titulo="Rasgos de tu poder">
                {p.rasgos.map((r) => <Desplegable key={r.name} titulo={r.name} detalle={r.tiene ? 'lo tienes' : `desde ${r.pb} PB`}>{r.description}</Desplegable>)}
            </Seccion>
        </div>
    );
}

// Un valor fijo, que no cambia con los puntos de golpe ni las transformaciones
function NivelAMano({ p, ocupado, onGuarda }) {
    const [texto, setTexto] = useState(String(p.nivel_de_poder));
    return (
        <form className={`${cajaCls} p-3 space-y-2`} onSubmit={(e) => { e.preventDefault(); onGuarda(Number(texto)); }}>
            <Campo etiqueta="Nivel de poder a mano">
                <input type="number" inputMode="numeric" required min={0} max={999999999999} value={texto} onChange={(e) => setTexto(e.target.value)} className={inputCls} />
            </Campo>
            <p className="text-xs max-md:text-sm text-suave">Se queda fijo aunque cambien tus puntos de golpe o te transformes, hasta que vuelvas a calcularlo.</p>
            <div className="flex flex-wrap gap-1.5">
                <button type="submit" disabled={ocupado} className={botonPrincipalCls}>Guardar</button>
                {p.nivel_manual !== null && <button type="button" disabled={ocupado} onClick={() => onGuarda(null)} className={botonCls}>Volver a calcularlo</button>}
            </div>
        </form>
    );
}

function Transformacion({ t, p, cambia, ocupado }) {
    const [puntos, setPuntos] = useState(1);
    const estado = t.activa ? 'activa' : t.usada ? 'usada hasta un descanso largo' : t.dominada ? 'la dominas' : 'sin aprender';
    return (
        <Desplegable titulo={t.name} detalle={estado}
            pie={t.dominada > 0 && !t.activa && !t.usada && (
                <div className="space-y-1.5">
                    {t.clases.filter((c) => c.nivel <= t.dominada).map((c) => {
                        const elige = Array.isArray(c.coste);
                        const coste = elige ? puntos : c.coste;
                        return (
                            <div key={c.nivel} className="flex gap-1.5">
                                {elige && (
                                    <select aria-label={`Puntos de Batalla para ${t.name}`} value={puntos} onChange={(e) => setPuntos(Number(e.target.value))} className={`${selectCls} !w-auto`}>
                                        {Array.from({ length: c.coste[1] }, (_, i) => <option key={i} value={i + 1}>{i + 1} PB</option>)}
                                    </select>
                                )}
                                <button type="button" disabled={ocupado || p.quedan < coste} onClick={() => cambia('transforma', { id: t.id, nivel: c.nivel, puntos: coste })} className={`${botonPrincipalCls} flex-1`}>
                                    {t.clases.length > 1 ? c.nombre : 'Transformarte'} ({coste} PB)
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}>
            <p>{t.description}</p>
            <p className="mt-1">Arte de {t.arte} · {t.duracion} · potencia {t.potencia.map(nombreDeCaracteristica).join(', ')} · CD {t.cd}{t.acumulable && ' · se puede usar con otra a la vez'}</p>
            {t.clases.map((c) => (
                <div key={c.nivel} className="mt-3 space-y-1">
                    <p className="font-semibold text-texto">{c.nombre}: {Array.isArray(c.coste) ? `de ${c.coste[0]} a ${c.coste[1]}` : c.coste} PB, estrés CD {c.cd}, poder ×{numero(c.multiplicador)}{Array.isArray(c.coste) && ' por punto'}</p>
                    {c.propiedades.map(([nombre, texto]) => <p key={nombre}><b className="text-texto">{nombre}.</b> {texto}</p>)}
                </div>
            ))}
            <div className="mt-3 space-y-1.5">
                {t.clases.filter((c) => c.nivel > t.fija).map((c) => (
                    <Opcion key={c.nivel} tipo="checkbox" marcada={t.dominada >= c.nivel} disabled={ocupado || Boolean(t.activa)} titulo={t.clases.length > 1 ? `Domino ${c.nombre}` : 'La domino'}
                        onChange={() => cambia('aprende', { id: t.id, nivel: t.dominada >= c.nivel ? (t.clases.findLast((o) => o.nivel < c.nivel)?.nivel ?? 0) : c.nivel })} />
                ))}
            </div>
        </Desplegable>
    );
}

// Los conjuros que se aprenden con el arte de Alma. Se lanzan desde la pestaña Conjuros
function Alma({ p, cambia, ocupado }) {
    const [texto, setTexto] = useState(null);
    const [conjuros, setConjuros] = useState(null);
    const [error, setError] = useState('');
    const encontrados = texto === null || !conjuros ? [] : conjuros
        .filter((s) => s.level > 0 && s.level <= p.nivel_alma && !p.alma.some((a) => a.id === s.id) && normaliza(s.name).includes(normaliza(texto)))
        .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));
    const lleno = p.alma.length >= p.max_alma;

    function abre() {
        setTexto('');
        setError('');
        cargaManual().then((m) => setConjuros(m.conjuros)).catch((e) => setError(primerError(e)));
    }

    return (
        <Seccion titulo="Conjuros del arte de Alma" extra={texto !== null && <button type="button" onClick={() => setTexto(null)} className="text-xs max-md:text-sm max-md:min-h-11 max-md:px-2 text-suave">Cerrar</button>}>
            <Cupo nombre="Aprendidos con un maestro" lleva={p.alma.length} maximo={p.max_alma} />
            {p.alma.map(({ id, name, level }) => (
                <div key={id} className="flex items-center gap-2 text-sm text-texto">
                    <span className="flex-1">{name} <span className="text-xs text-tenue">{nivelDeConjuro(level)}</span></span>
                    <button type="button" disabled={ocupado} aria-label={`Olvidar ${name}`} onClick={() => cambia('alma', { conjuro: id, quita: true })} className={botonCls}>Olvidar</button>
                </div>
            ))}
            {texto === null && !lleno && <button type="button" onClick={abre} className={botonCls}>Aprender un conjuro</button>}
            {texto !== null && !lleno && (
                <>
                    <input type="search" aria-label="Buscar un conjuro para tu alma" placeholder={`De cualquier clase, hasta nivel ${p.nivel_alma}`} value={texto} onChange={(e) => setTexto(e.target.value)} className={inputCls} />
                    <ul className={`${cajaCls} divide-y divide-borde max-h-80 max-md:max-h-[60dvh] overflow-y-auto`}>
                        {encontrados.slice(0, MAXIMO).map((s) => (
                            <li key={s.id} className="flex items-start justify-between gap-3 px-3 py-2">
                                <span className="text-sm text-texto">{s.name} <span className="text-xs text-tenue">{nivelDeConjuro(s.level)}</span><span className="text-xs text-tenue line-clamp-2">{s.description}</span></span>
                                <button type="button" disabled={ocupado} aria-label={`Aprender ${s.name}`} onClick={() => cambia('alma', { conjuro: s.id })} className={botonCls}>Aprender</button>
                            </li>
                        ))}
                        {encontrados.length === 0 && <li className="px-3 py-2 text-xs text-tenue">{error || (conjuros ? 'Ningún conjuro coincide.' : 'Cargando los conjuros…')}</li>}
                        {encontrados.length > MAXIMO && <li className="px-3 py-2 text-xs text-tenue">Hay {encontrados.length - MAXIMO} más. Escribe parte del nombre para encontrarlos.</li>}
                    </ul>
                </>
            )}
        </Seccion>
    );
}

// Lo mismo para la ficha en papel
export function PoderImprimible({ pj }) {
    const p = pj.poder;
    if (!p) return null;
    const dominadas = p.transformaciones.filter((t) => t.dominada);
    return (
        <section>
            <h2 className="font-bold text-xs border-b border-black mb-1">Poder</h2>
            <p>Puntos de Batalla: {p.quedan} de {p.maximo} · Nivel de poder: {numero(p.nivel_de_poder)}{p.vuelo > 0 && ` · Vuelo: ${p.vuelo} pies`}</p>
            <p>{p.artes.map((a) => `${a.name}: rango ${a.rango} (d${a.caras})`).join(' · ')}</p>
            {dominadas.length > 0 && <p>Transformaciones: {dominadas.map((t) => (t.clases.length > 1 ? `${t.name} (${t.clases.find((c) => c.nivel === t.dominada).nombre})` : t.name)).join(', ')}</p>}
        </section>
    );
}
