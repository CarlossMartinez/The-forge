import { useState } from 'react';
import { botonCls, cajaCls, inputCls } from '../../utiles';

// La aplicación móvil cambia este archivo por movil/src/Compartir.jsx, que comparte copias sin servidor
export default function Compartir({ pj, pide, ocupado, onCompartido }) {
    const [copiado, setCopiado] = useState(false);
    const enlace = pj.compartido && `${window.location.origin}/compartido/${pj.compartido}`;

    async function comparte(metodo) {
        const res = await pide(metodo, 'compartir');
        if (res) onCompartido(res.token);
    }
    async function copia() {
        try {
            await navigator.clipboard.writeText(enlace);
            setCopiado(true);
        } catch {
            setCopiado(false);
        }
    }

    return (
        <div className={`${cajaCls} p-3 space-y-2 text-xs max-md:text-sm text-suave`}>
            {enlace ? (
                <>
                    <p>Quien tenga este enlace puede ver la ficha, sin tus notas y sin cambiar nada.</p>
                    <input readOnly aria-label="Enlace de la ficha" value={enlace} onFocus={(e) => e.target.select()} className={inputCls} />
                    <div className="flex gap-1.5">
                        <button type="button" onClick={copia} className={botonCls}>{copiado ? 'Copiado' : 'Copiar enlace'}</button>
                        <button type="button" disabled={ocupado} onClick={() => comparte('delete')} className={botonCls}>Dejar de compartir</button>
                    </div>
                </>
            ) : (
                <>
                    <p>Se crea un enlace para que cualquiera que lo tenga pueda ver la ficha, sin tus notas y sin cambiar nada.</p>
                    <button type="button" disabled={ocupado} onClick={() => comparte('post')} className={botonCls}>Crear enlace</button>
                </>
            )}
        </div>
    );
}

export function AvisoEliminar({ nombre }) {
    return <p>{nombre} dejará de aparecer entre tus personajes y su enlace compartido dejará de funcionar.</p>;
}
