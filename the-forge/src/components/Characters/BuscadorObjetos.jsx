import { useMemo, useState } from 'react';
import { T } from '../../terminos';
import { cajaCls, inputCls, normaliza, selectCls } from '../../utiles';

const MAXIMO = 40;

// Lista de objetos con filtro. accion es el texto del botón; dinero, lo que queda por gastar (null si no se paga)
export default function BuscadorObjetos({ objetos, accion, dinero = null, onElige }) {
    const [texto, setTexto] = useState('');
    const [tipo, setTipo] = useState('');
    const tipos = useMemo(() => [...new Set(objetos.map((o) => o.type))].sort(), [objetos]);
    const encontrados = useMemo(() => {
        const busca = normaliza(texto);
        return objetos.filter((o) => (!tipo || o.type === tipo) && normaliza(o.name).includes(busca));
    }, [objetos, texto, tipo]);

    return (
        <div className="space-y-2">
            <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-2">
                <input type="search" aria-label="Buscar un objeto" placeholder="Buscar un objeto" value={texto} onChange={(e) => setTexto(e.target.value)} className={inputCls} />
                <select aria-label="Tipo de objeto" value={tipo} onChange={(e) => setTipo(e.target.value)} className={selectCls}>
                    <option value="">Todos los tipos</option>
                    {tipos.map((t) => <option key={t}>{t}</option>)}
                </select>
            </div>
            <ul className={`${cajaCls} divide-y divide-borde max-h-72 max-md:max-h-[60dvh] overflow-y-auto`}>
                {encontrados.slice(0, MAXIMO).map((o) => (
                    <li key={o.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span className="min-w-0 text-sm text-texto">
                            {o.name}
                            <span className="block text-xs text-tenue">
                                {[o.type, o.datos?.dano && `${o.datos.dano} ${o.datos.tipo_dano ?? ''}`, o.datos?.armadura && `CA ${o.datos.armadura === 'escudo' ? '+' : ''}${o.datos.ca}`, o.value != null && `${o.value} ${T.moneda}`].filter(Boolean).join(' · ')}
                            </span>
                        </span>
                        <button type="button" aria-label={`${accion} ${o.name}`} disabled={dinero !== null && (o.value ?? 0) > dinero} onClick={() => onElige(o)}
                            className="shrink-0 text-xs max-md:text-sm max-md:min-h-11 text-acento disabled:opacity-30 px-2 max-md:px-3 py-1 border border-borde-fuerte rounded enabled:hover:border-acento-borde">
                            {accion}
                        </button>
                    </li>
                ))}
                {encontrados.length === 0 && <li className="px-3 py-2 text-xs text-tenue">Ningún objeto coincide.</li>}
                {encontrados.length > MAXIMO && <li className="px-3 py-2 text-xs text-tenue">Hay {encontrados.length - MAXIMO} más. Escribe parte del nombre para encontrarlos.</li>}
            </ul>
        </div>
    );
}
