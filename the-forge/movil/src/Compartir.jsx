import { useEffect, useMemo, useRef, useState } from 'react';
import { encode } from 'uqr';
import { Aviso, Opcion } from '../../src/components/ui';
import { botonCls, botonPrincipalCls, cajaCls, inputCls } from '../../src/utiles';
import { busca } from './almacen';
import { archivoDe, codigoDe, enlaceDe, MAXIMO_QR } from './compartir';
import { MUNDO, MUNDOS } from './mundo';
import { useNube } from './nube';
import { abreMenu, copiaTexto, entregaArchivo } from './entrega';

/**
 * Sustituye a src/components/Ficha/Compartir.jsx. Se comparte una copia de cómo está el personaje ahora: por enlace, por QR
 * o en un archivo.
 */
export default function Compartir({ pj }) {
    const [conNotas, setConNotas] = useState(false);
    const [copia, setCopia] = useState(null);
    const [verQR, setVerQR] = useState(false);
    const [aviso, setAviso] = useState('');
    const tieneNotas = Boolean(pj.detalles.notas);

    // Se prepara antes de pulsar: el menú de compartir solo se abre justo al tocar un botón
    useEffect(() => {
        let vigente = true;
        (async () => {
            const personaje = await busca(pj.id);
            const enlace = enlaceDe(await codigoDe(personaje, { notas: conNotas }));
            const corto = enlace.length <= MAXIMO_QR ? enlace : enlaceDe(await codigoDe(personaje, { textos: false }));
            if (vigente) setCopia({ personaje, enlace, qr: corto.length <= MAXIMO_QR ? corto : null, sinTextos: corto !== enlace });
        })().catch(() => { if (vigente) setAviso('No se ha podido preparar la copia. Cierra la aplicación y vuelve a abrirla.'); });
        return () => { vigente = false; };
    }, [pj, conNotas]);

    async function envia() {
        if (!await abreMenu({ title: pj.name, text: `${pj.name}, ${MUNDOS[MUNDO].personaje}`, url: copia.enlace })) await copiaEnlace();
    }
    async function copiaEnlace() {
        setAviso(await copiaTexto(copia.enlace) ? 'Enlace copiado. Pégalo donde quieras enviarlo.' : 'No se ha podido copiar. Mantén pulsado el enlace de abajo para copiarlo.');
    }

    return (
        <div className={`${cajaCls} p-3 space-y-3 text-xs max-md:text-sm text-suave`}>
            <p>Se envía una copia de cómo está ahora. Quien la reciba la guarda como un personaje suyo, y lo que cambiéis después no pasa de uno a otro.</p>
            {tieneNotas && <Opcion tipo="checkbox" marcada={conNotas} onChange={() => setConNotas(!conNotas)} titulo="Incluir mis notas de partida" descripcion="Si no lo marcas, la copia va sin ellas." />}
            <div className="grid grid-cols-2 gap-1.5">
                <button type="button" disabled={!copia} onClick={envia} className={`${botonPrincipalCls} col-span-2`}>Enviar enlace</button>
                <button type="button" disabled={!copia} onClick={copiaEnlace} className={botonCls}>Copiar enlace</button>
                <button type="button" disabled={!copia} onClick={() => setVerQR(true)} className={botonCls}>Ver código QR</button>
                <button type="button" disabled={!copia} onClick={() => entregaArchivo(archivoDe([copia.personaje], { notas: conNotas }), pj.name)} className={`${botonCls} col-span-2`}>Guardar en un archivo</button>
            </div>
            {aviso && <Aviso>{aviso}</Aviso>}
            {copia && aviso.startsWith('No') && <input readOnly aria-label="Enlace del personaje" value={copia.enlace} onFocus={(e) => e.target.select()} className={inputCls} />}
            {copia && verQR && (
                <Ventana titulo={pj.name} onCierra={() => setVerQR(false)}>
                    {copia.qr ? (
                        <>
                            <QR texto={copia.qr} nombre={pj.name} />
                            <p>Apunta con la cámara del otro móvil y toca el enlace que aparece.</p>
                            {copia.sinTextos && <Aviso>La historia no cabe en un QR: esta copia va sin los textos{conNotas && ' ni las notas'}. Con el enlace o el archivo se envía todo.</Aviso>}
                        </>
                    ) : <Aviso>Este personaje lleva demasiadas cosas para un QR. Usa el enlace o el archivo.</Aviso>}
                </Ventana>
            )}
        </div>
    );
}

// A pantalla completa en el móvil, para que el código salga lo más grande posible
function Ventana({ titulo, onCierra, children }) {
    const dialogo = useRef(null);
    useEffect(() => { dialogo.current.showModal(); }, []);
    return (
        <dialog ref={dialogo} aria-label={`Código QR de ${titulo}`} onClose={onCierra}
            className="m-auto w-full max-w-md max-md:h-dvh max-md:max-h-none max-md:max-w-none bg-fondo text-suave text-sm md:rounded-lg md:border border-borde backdrop:bg-black/60">
            <div className="min-h-full p-4 flex flex-col justify-center gap-4 text-center">
                <h2 className="text-lg font-bold text-titulo break-words">{titulo}</h2>
                {children}
                <button type="button" onClick={() => dialogo.current.close()} className={botonCls}>Cerrar</button>
            </div>
        </dialog>
    );
}

// Siempre negro sobre blanco, también en modo oscuro: muchos lectores no entienden el contrario
function QR({ texto, nombre }) {
    const { size, trazo } = useMemo(() => {
        const { size, data } = encode(texto, { ecc: 'L', border: 4 });
        return { size, trazo: data.flatMap((fila, y) => fila.map((negro, x) => (negro ? `M${x} ${y}h1v1h-1z` : ''))).join('') };
    }, [texto]);
    return (
        <svg role="img" aria-label={`Código QR de ${nombre}`} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className="block w-[calc(100%+1rem)] -mx-2 rounded bg-white">
            <path d={trazo} fill="#000" />
        </svg>
    );
}

export function AvisoEliminar({ nombre }) {
    const { usuario } = useNube();
    return <p>{nombre} se borra de este dispositivo{usuario && ', de tu cuenta y de tus otros dispositivos,'} y no se puede recuperar. Si quieres conservarlo, guárdalo antes en un archivo desde Compartir.</p>;
}
