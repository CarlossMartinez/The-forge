import { useState } from 'react';
import { botonCls, cajaCls, conSigno, inputCls, selectCls, tiraDado } from '../../utiles';
import { BotonPunto, Opcion } from '../ui';

const ESTANDAR = [15, 14, 13, 12, 10, 8];
const COSTE = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const PUNTOS = 27;

const METODOS = [
    ['estandar', 'Valores estándar', 'Repartes 15, 14, 13, 12, 10 y 8.'],
    ['puntos', 'Compra por puntos', 'Gastas 27 puntos, con valores de 8 a 15.'],
    ['tirada', 'Tirar los dados', '4d6 quitando el menor, seis veces.'],
    ['manual', 'Escribir los valores', 'Para lo que haya decidido tu mesa.'],
];

const mod = (v) => Math.floor((v - 10) / 2);
const cuatroD6 = () => {
    const dados = Array.from({ length: 4 }, () => tiraDado(6)).sort((a, b) => a - b);
    return dados.slice(1).reduce((a, b) => a + b, 0);
};

/**
 * valor: { metodo, valores: { STR: 15, ... }, tiradas: [..] }. En los dos métodos de reparto, un valor null está sin poner.
 */
export default function Caracteristicas({ lista, valor, final, onCambia }) {
    const { metodo, valores, tiradas } = valor;
    const [tirando, setTirando] = useState(false);
    const reparto = metodo === 'estandar' ? ESTANDAR : metodo === 'tirada' ? tiradas : null;
    const gastados = metodo === 'puntos' ? Object.values(valores).reduce((t, v) => t + (COSTE[v] ?? 0), 0) : 0;

    function cambiaMetodo(nuevo) {
        const inicial = { estandar: null, tirada: null, puntos: 8, manual: 10 }[nuevo];
        onCambia({ metodo: nuevo, tiradas: [], valores: Object.fromEntries(lista.map((c) => [c.siglas, inicial])) });
    }

    // Quedan libres los que no se hayan puesto en otra característica (puede haber valores repetidos)
    function libres(siglas) {
        const quedan = [...reparto];
        lista.forEach((c) => {
            const i = c.siglas === siglas ? -1 : quedan.indexOf(valores[c.siglas]);
            if (i >= 0) quedan.splice(i, 1);
        });
        return [...new Set(quedan)].sort((a, b) => b - a);
    }

    function tira() {
        setTirando(true);
        onCambia({ ...valor, tiradas: Array.from({ length: 6 }, cuatroD6).sort((a, b) => b - a), valores: Object.fromEntries(lista.map((c) => [c.siglas, null])) });
        setTimeout(() => setTirando(false), 400);
    }

    const pon = (siglas, v) => onCambia({ ...valor, valores: { ...valores, [siglas]: v } });

    return (
        <div className="space-y-3">
            <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-1.5">
                {METODOS.map(([id, titulo, descripcion]) => (
                    <Opcion key={id} tipo="radio" name="metodo" marcada={metodo === id} onChange={() => cambiaMetodo(id)} titulo={titulo} descripcion={descripcion} />
                ))}
            </div>
            {metodo === 'puntos' && <p className="text-sm text-stone-400">Te quedan <span className="font-bold text-amber-500">{PUNTOS - gastados}</span> puntos.</p>}
            {metodo === 'tirada' && (
                <div className="flex items-center gap-3 flex-wrap">
                    <button type="button" onClick={tira} disabled={tirando} className={botonCls}>{tiradas.length ? 'Volver a tirar' : 'Tirar 4d6 seis veces'}</button>
                    {tiradas.length > 0 && <span className="text-sm text-stone-300">{tiradas.join(' · ')}</span>}
                </div>
            )}
            {(metodo !== 'tirada' || tiradas.length > 0) && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {lista.map((c) => {
                        const v = valores[c.siglas];
                        const total = final?.[c.siglas]?.valor;
                        return (
                            <div key={c.siglas} className={`${cajaCls} p-2 text-center space-y-1`}>
                                <p className="text-[11px] text-stone-400">{c.nombre}</p>
                                {reparto && (
                                    <select aria-label={c.nombre} value={v ?? ''} onChange={(e) => pon(c.siglas, e.target.value ? Number(e.target.value) : null)} className={selectCls}>
                                        <option value="">Elige</option>
                                        {libres(c.siglas).map((n) => <option key={n} value={n}>{n}</option>)}
                                    </select>
                                )}
                                {metodo === 'puntos' && (
                                    <div className="flex items-center justify-between">
                                        <BotonPunto etiqueta={`Bajar ${c.nombre}`} disabled={v <= 8} onClick={() => pon(c.siglas, v - 1)}>-</BotonPunto>
                                        <span className="font-bold text-stone-100">{v}</span>
                                        <BotonPunto etiqueta={`Subir ${c.nombre}`} disabled={v >= 15 || COSTE[v + 1] - COSTE[v] > PUNTOS - gastados} onClick={() => pon(c.siglas, v + 1)}>+</BotonPunto>
                                    </div>
                                )}
                                {metodo === 'manual' && (
                                    <input type="number" aria-label={c.nombre} min={1} max={30} value={v ?? ''} onChange={(e) => pon(c.siglas, e.target.value === '' ? null : Math.min(30, Math.max(1, Number(e.target.value))))} className={`${inputCls} text-center`} />
                                )}
                                {v != null && (
                                    <p className="text-xs text-stone-500">
                                        {total != null && total !== v && <>con bonos <span className="text-stone-200">{total}</span> · </>}
                                        <span className="text-amber-500 font-medium">{conSigno(mod(total ?? v))}</span>
                                    </p>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
