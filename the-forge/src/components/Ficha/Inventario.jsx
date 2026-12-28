import { useState } from 'react';
import api from '../../api';
import { terminosDe } from '../../terminos';
import { botonCls, inputCls, primerError } from '../../utiles';
import BuscadorObjetos from '../Characters/BuscadorObjetos';
import { Aviso, BotonPunto, Campo, Desplegable, Seccion } from '../ui';

export default function Inventario({ pj, pide, guarda, ocupado }) {
    const [catalogo, setCatalogo] = useState(null);
    const [error, setError] = useState('');
    const { carga, ca } = pj.ficha;
    const { monedas, moneda } = terminosDe(pj.apartado);

    async function abre() {
        setError('');
        try {
            setCatalogo((await api.get('/creacion', { params: { apartado: pj.apartado } })).data.objetos);
        } catch (e) {
            setError(primerError(e));
        }
    }

    function guardaMoneda(clave, texto) {
        const valor = Math.max(0, Math.floor(Number(texto) || 0));
        if (valor !== (pj.monedas[clave] ?? 0)) guarda({ monedas: { ...pj.monedas, [clave]: valor } });
    }

    return (
        <div className="space-y-5">
            <Seccion titulo="Dinero">
                <div className={monedas.length > 1 ? 'grid grid-cols-5 gap-1.5' : 'max-w-40'}>
                    {monedas.map(([clave, nombre]) => (
                        <Campo key={clave} etiqueta={nombre}>
                            <input key={pj.monedas[clave] ?? 0} type="number" inputMode="numeric" min={0} defaultValue={pj.monedas[clave] ?? 0} onBlur={(e) => guardaMoneda(clave, e.target.value)} className={`${inputCls} !px-1 text-center`} />
                        </Campo>
                    ))}
                </div>
            </Seccion>

            <Seccion titulo="Objetos" extra={<span className={`text-xs ${carga.actual > carga.maxima ? 'text-alerta' : 'text-tenue'}`}>{carga.actual} de {carga.maxima} lb</span>}>
                {ca.sin_competencia.length > 0 && <Aviso>No tienes competencia con {ca.sin_competencia.join(' ni con ')}: tienes desventaja con Fuerza y Destreza y no puedes lanzar conjuros.</Aviso>}
                {pj.items.length === 0 && <p className="text-sm text-suave">No llevas nada encima.</p>}
                {pj.items.map((o) => {
                    const puesto = o.datos?.dano || o.datos?.armadura || o.modificadores?.length;
                    return (
                        <Desplegable key={o.id} titulo={o.name} detalle={[o.quantity > 1 && `×${o.quantity}`, o.is_equipped && 'equipado', o.is_attuned && 'sintonizado'].filter(Boolean).join(' · ')}>
                            <p>{o.description}</p>
                            <div className="flex flex-wrap items-center gap-2 mt-2">
                                <BotonPunto etiqueta={`Uno menos de ${o.name}`} disabled={o.quantity <= 1 || ocupado} onClick={() => pide('put', `objetos/${o.id}`, { cantidad: o.quantity - 1 })}>-</BotonPunto>
                                <span className="text-texto w-6 text-center">{o.quantity}</span>
                                <BotonPunto etiqueta={`Uno más de ${o.name}`} disabled={ocupado} onClick={() => pide('put', `objetos/${o.id}`, { cantidad: o.quantity + 1 })}>+</BotonPunto>
                                {puesto && <button type="button" disabled={ocupado} className={botonCls} onClick={() => pide('put', `objetos/${o.id}`, { equipado: !o.is_equipped })}>{o.is_equipped ? 'Guardar' : 'Equipar'}</button>}
                                {o.datos?.sintonizacion && <button type="button" disabled={ocupado} className={botonCls} onClick={() => pide('put', `objetos/${o.id}`, { sintonizado: !o.is_attuned })}>{o.is_attuned ? 'Dejar de sintonizar' : 'Sintonizar'}</button>}
                                <button type="button" disabled={ocupado} className={`${botonCls} text-peligro`} onClick={() => pide('delete', `objetos/${o.id}`)}>Quitar</button>
                            </div>
                            {o.datos?.sintonizacion && !(o.is_attuned && o.is_equipped) && o.modificadores?.length > 0 && <p className="mt-2 text-tenue">Tiene efecto cuando está equipado y sintonizado.</p>}
                        </Desplegable>
                    );
                })}
            </Seccion>

            {error && <Aviso tono="error">{error}</Aviso>}
            {!catalogo ? <button type="button" onClick={abre} className={botonCls}>Añadir objetos</button> : (
                <Seccion titulo="Añadir objetos" extra={<button type="button" onClick={() => setCatalogo(null)} className="text-xs max-md:text-sm max-md:min-h-11 max-md:px-2 text-suave">Cerrar</button>}>
                    <BuscadorObjetos objetos={catalogo} accion="Añadir" moneda={moneda} onElige={(o) => pide('post', 'objetos', { item_id: o.id })} />
                </Seccion>
            )}
        </div>
    );
}
