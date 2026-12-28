import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Aviso, Desplegable, Opcion, Pagina } from '../components/ui';
import { inputCls, normaliza, primerError } from '../utiles';
import { SECCIONES } from './apartados';
import { cargaManual } from './manual';

// Una parte del manual de Dragon Ball, para consultarla: /dragon-ball/manual/origenes, /dragon-ball/manual/tecnicas...
export default function Apartado() {
    const { clave } = useParams();
    const [manual, setManual] = useState(null);
    const [error, setError] = useState('');
    const apartado = SECCIONES.find((a) => a.clave === clave);
    useEffect(() => { cargaManual().then(setManual).catch((e) => setError(primerError(e))); }, []);

    if (!apartado) return <Navigate to="/dragon-ball" replace />;
    return (
        <Pagina ancho="max-w-3xl">
            <div>
                <Link to="/dragon-ball" className="inline-flex items-center min-h-11 text-sm text-suave hover:text-titulo">‹ Dragon Ball</Link>
                <h1 className="text-2xl font-bold text-titulo">{apartado.nombre}</h1>
            </div>
            {error && <Aviso tono="error">{error}</Aviso>}
            {manual ? <Lista apartado={apartado} manual={manual} /> : !error && <p className="text-tenue text-sm text-center py-24">Cargando el manual…</p>}
        </Pagina>
    );
}

function Lista({ apartado, manual }) {
    const [texto, setTexto] = useState('');
    const [soloPropio, setSoloPropio] = useState(Boolean(apartado.filtra));
    const entradas = useMemo(() => apartado.entradas(manual), [apartado, manual]);
    const busca = normaliza(texto);
    // También por lo que lleva dentro: «Kaioshin» es un tipo de shinjin
    const visibles = entradas.filter((e) => (!soloPropio || e.propio) && [e, ...(e.dentro ?? [])].some((x) => normaliza(x.name).includes(busca)));

    return (
        <>
            {entradas.length > 9 && <input type="search" aria-label={`Buscar en ${apartado.nombre}`} placeholder="Buscar por nombre" value={texto} onChange={(e) => setTexto(e.target.value)} className={inputCls} />}
            {apartado.filtra && (
                <Opcion tipo="checkbox" marcada={soloPropio} onChange={() => setSoloPropio(!soloPropio)} titulo="Solo lo propio de Dragon Ball" descripcion="Sin marcar, salen también los de las reglas básicas que el manual deja usar." />
            )}
            <div className="space-y-1.5">
                {visibles.map((e) => <Entrada key={e.id} e={e} />)}
                {visibles.length === 0 && <p className="text-sm text-suave">Nada coincide con «{texto}».</p>}
            </div>
        </>
    );
}

function Entrada({ e }) {
    return (
        <Desplegable titulo={e.name} detalle={e.detalle}>
            <p>{e.description}</p>
            {e.partes?.map(([nombre, texto], i) => <p key={i} className="mt-2"><b className="text-texto">{nombre}.</b> {texto}</p>)}
            {e.dentro?.length > 0 && <div className="mt-3 space-y-1.5">{e.dentro.map((d) => <Entrada key={d.id} e={d} />)}</div>}
        </Desplegable>
    );
}
