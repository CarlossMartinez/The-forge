import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api';
import FichaImprimible from '../components/Ficha/FichaImprimible';
import SelectorTema from '../components/SelectorTema';
import { Aviso } from '../components/ui';
import { botonCls, primerError } from '../utiles';

// La ficha para imprimir o guardar en PDF. Con token es la versión pública de solo lectura
export default function ImprimirFicha() {
    const { id, token } = useParams();
    const [pj, setPj] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        api.get(token ? `/compartidos/${token}` : `/characters/${id}`)
            .then((r) => { setPj(r.data.character); document.title = r.data.character.name; })
            .catch((e) => setError(e.response?.status === 404 ? 'Esta ficha no existe o ya no se comparte.' : primerError(e)));
        return () => { document.title = 'The Forge'; };
    }, [id, token]);

    return (
        <div className="min-h-screen bg-fondo print:bg-white py-4 print:py-0">
            <style>{'@page { margin: 12mm }'}</style>
            <div className="max-w-[190mm] mx-auto px-2 pb-3 flex items-center justify-between gap-3 print:hidden">
                {token ? <span className="text-xs text-tenue">Ficha compartida, solo lectura</span> : <Link to={`/Personaje/${id}`} className="inline-flex items-center max-md:min-h-11 text-xs max-md:text-sm text-suave">Volver a la ficha</Link>}
                <div className="flex items-center gap-1">
                    <SelectorTema />
                    <button type="button" disabled={!pj} onClick={() => window.print()} className={botonCls}>Imprimir o guardar en PDF</button>
                </div>
            </div>
            {error && <div className="max-w-xl mx-auto px-4"><Aviso tono="error">{error}</Aviso></div>}
            {pj && <FichaImprimible pj={pj} />}
        </div>
    );
}
