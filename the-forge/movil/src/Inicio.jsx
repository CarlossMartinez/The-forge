import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../src/api';
import CharacterGrid from '../../src/components/Characters/CharacterGrid';
import { Aviso, Desplegable, Pagina, Seccion } from '../../src/components/ui';
import { botonCls, cajaCls, enlacePrincipalCls, primerError } from '../../src/utiles';
import { lista } from './almacen';
import { archivoDe } from './compartir';
import { entregaArchivo } from './entrega';
import { esIOS, instala, instalada, useInstalacion } from './instalacion';
import { MANUAL, VERSION_MANUAL } from './reglas/manual';

const enlaceCls = `${botonCls} hover:border-acento-borde`;

export default function Inicio() {
    const [personajes, setPersonajes] = useState(null);
    const [error, setError] = useState('');

    const carga = useCallback(() => {
        api.get('/characters').then((r) => { setPersonajes(r.data.characters); setError(''); }).catch((e) => setError(primerError(e)));
    }, []);
    useEffect(carga, [carga]);

    // Los hechos con el manual 1.x tenían otras razas
    const sinOrigen = (personajes ?? []).filter((p) => !p.race);

    async function guardaCopia() {
        try {
            // Es para uno mismo: con las notas
            await entregaArchivo(archivoDe(await lista(), { notas: true }), `the-forge-copia-${new Date().toLocaleDateString('sv')}`);
        } catch {
            setError('No se ha podido crear la copia de seguridad.');
        }
    }

    return (
        <Pagina ancho="max-w-5xl">
            {error && (
                <div className="space-y-3">
                    <Aviso tono="error">{error}</Aviso>
                    <button type="button" onClick={carga} className={botonCls}>Reintentar</button>
                </div>
            )}
            {personajes?.length === 0 && (
                <div className={`${cajaCls} px-4 py-10 text-center space-y-5`}>
                    <div className="space-y-1">
                        <h1 className="text-xl font-bold text-titulo">Crea tu primer aventurero</h1>
                        <p className="text-suave text-sm">Sin cuenta y sin conexión. Se guarda en este dispositivo.</p>
                    </div>
                    <div className="flex flex-col gap-2 max-w-xs mx-auto">
                        <Link to="/nuevoPersonaje" className={enlacePrincipalCls}>Crear personaje</Link>
                        <Link to="/importar" className={enlaceCls}>Importar uno que ya existe</Link>
                    </div>
                </div>
            )}
            {personajes?.length > 0 && (
                <>
                    <div className="flex items-center justify-between gap-3">
                        <h1 className="text-2xl font-bold text-titulo">Tus personajes</h1>
                        <Link to="/nuevoPersonaje" className={`${enlacePrincipalCls} shrink-0`}>Crear personaje</Link>
                    </div>
                    {sinOrigen.length > 0 && (
                        <Aviso>
                            <p>La aplicación usa ahora el manual de Dragon Ball. Estos personajes conservan su clase, su nivel y sus conjuros, pero hay que elegirles el origen y el trasfondo. Si su subclase no está en el manual, se elige otra al subir de nivel:</p>
                            <ul className="mt-1 list-disc pl-4">{sinOrigen.map((p) => <li key={p.id}><Link className="underline max-md:inline-block max-md:py-2" to={`/Personaje/${p.id}/editar`}>{p.name}</Link></li>)}</ul>
                        </Aviso>
                    )}
                    <CharacterGrid characters={personajes} />
                    <Seccion titulo="Copias">
                        <p className="text-sm text-suave">Tus personajes solo están en este dispositivo. Guarda una copia de vez en cuando: si borras los datos del navegador o cambias de móvil, se recuperan con Importar.</p>
                        <div className="grid grid-cols-2 gap-1.5 md:max-w-md">
                            <button type="button" onClick={guardaCopia} className={botonCls}>Guardar copia</button>
                            <Link to="/importar" className={enlaceCls}>Importar</Link>
                        </div>
                    </Seccion>
                </>
            )}
            <Instalar />
            <Desplegable titulo="Sobre la aplicación" detalle={`Manual ${VERSION_MANUAL}`}>
                <p>{MANUAL.description}</p>
            </Desplegable>
        </Pagina>
    );
}

function Instalar() {
    const { puedeInstalar } = useInstalacion();
    if (instalada() || (!puedeInstalar && !esIOS())) return null;
    return (
        <Seccion titulo="Tenla como una aplicación más">
            {puedeInstalar ? (
                <>
                    <p className="text-sm text-suave">Se abre desde su icono, a pantalla completa y sin conexión.</p>
                    <button type="button" onClick={instala} className={`${botonCls} max-md:w-full`}>Instalar</button>
                </>
            ) : <p className="text-sm text-suave">En Safari, toca Compartir y después «Añadir a pantalla de inicio». Hazlo antes de crear personajes: la aplicación instalada no ve los que guardes en Safari, y Safari puede borrarlos si pasas una semana sin entrar.</p>}
        </Seccion>
    );
}
