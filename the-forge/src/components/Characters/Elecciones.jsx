import { Opcion } from '../ui';

/**
 * Lo que deja elegir una raza, una clase, un rasgo... La lista viene de ficha.elecciones.
 * onElige(clave, elegido) recibe la lista completa de lo elegido.
 */
export default function Elecciones({ lista, onElige, disabled }) {
    return lista.map((e) => (
        <fieldset key={e.clave} disabled={disabled} className="space-y-1.5">
            <legend className="text-sm text-stone-300 mb-1.5">
                {e.titulo} <span className="text-xs text-stone-500">· {e.origen} · {e.elegido.length} de {e.cantidad}
                    {e.que === 'caracteristica' && ` (+${e.valor})`}</span>
            </legend>
            {e.opciones.length === 0 && <p className="text-xs text-stone-500">Todavía no hay nada que elegir aquí.</p>}
            <div className={`grid gap-1.5 ${e.que === 'opcion' && e.opciones.some((o) => o.descripcion) ? '' : 'grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3'}`}>
                {e.opciones.map((o) => {
                    const marcada = e.elegido.includes(o.id);
                    const una = e.cantidad === 1;
                    return (
                        <Opcion key={o.id} tipo={una ? 'radio' : 'checkbox'} name={e.clave} marcada={marcada}
                            disabled={!una && !marcada && e.pendientes === 0} titulo={o.nombre} descripcion={o.descripcion}
                            onChange={() => onElige(e.clave, una ? [o.id] : marcada ? e.elegido.filter((id) => id !== o.id) : [...e.elegido, o.id])} />
                    );
                })}
            </div>
        </fieldset>
    ));
}
