import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../src/api';
import CharacterGrid from '../../src/components/Characters/CharacterGrid';
import SeccionesDelManual from '../../src/dragonball/SeccionesDelManual';
import { Aviso, Desplegable, Pagina, Seccion } from '../../src/components/ui';
import { botonCls, cajaCls, enlacePrincipalCls, primerError } from '../../src/utiles';
import { lista } from './almacen';
import { EstadoDeCuenta } from './Cuenta';
import { archivoDe } from './compartir';
import { entregaArchivo } from './entrega';
import { esIOS, instala, instalada, useInstalacion } from './instalacion';
import { cambiaMundo, MUNDO, mundoDe, MUNDOS } from './mundo';
import { HAY_CUENTAS, useNube } from './nube';
import { MANUAL, VERSION_MANUAL } from './reglas/manual';

const enlaceCls = `${botonCls} hover:border-acento-borde`;

export default function Inicio() {
    const [personajes, setPersonajes] = useState(null);
    const [error, setError] = useState('');
    const { usuario, cambios } = useNube();

    const carga = useCallback(() => {
        api.get('/characters').then((r) => { setPersonajes(r.data.characters); setError(''); }).catch((e) => setError(primerError(e)));
    }, []);
    useEffect(carga, [carga, cambios]);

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
            <Mundos cambios={cambios} />
            {error && (
                <div className="space-y-3">
                    <Aviso tono="error">{error}</Aviso>
                    <button type="button" onClick={carga} className={botonCls}>Reintentar</button>
                </div>
            )}
            {personajes?.length === 0 && (
                <div className={`${cajaCls} px-4 py-10 text-center space-y-5`}>
                    <div className="space-y-1">
                        <h1 className="text-xl font-bold text-titulo">{MUNDO === 'dragonball' ? 'Crea tu primer guerrero' : 'Crea tu primer aventurero'}</h1>
                        <p className="text-suave text-sm">{usuario ? 'Se guarda en este dispositivo y en tu cuenta.' : 'Sin cuenta y sin conexión. Se guarda en este dispositivo.'}</p>
                    </div>
                    <div className="flex flex-col gap-2 max-w-xs mx-auto">
                        <Link to="/nuevoPersonaje" className={enlacePrincipalCls}>Crear personaje</Link>
                        <Link to="/importar" className={enlaceCls}>Importar uno que ya existe</Link>
                        {HAY_CUENTAS && !usuario && <Link to="/cuenta" className={enlaceCls}>Recuperar los de mi cuenta</Link>}
                    </div>
                </div>
            )}
            {personajes?.length > 0 && (
                <>
                    <div className="flex items-center justify-between gap-3">
                        <h1 className="text-2xl font-bold text-titulo">Tus personajes</h1>
                        <Link to="/nuevoPersonaje" className={`${enlacePrincipalCls} shrink-0`}>Crear personaje</Link>
                    </div>
                    <CharacterGrid characters={personajes} />
                    {HAY_CUENTAS && (
                        <Seccion titulo="Tu cuenta">
                            {usuario ? <EstadoDeCuenta /> : (
                                <>
                                    <p className="text-sm text-suave">Entra para guardar tus personajes también en la nube y tenerlos en todos tus dispositivos.</p>
                                    <Link to="/cuenta" className={`${enlaceCls} max-md:w-full`}>Entrar con Google</Link>
                                </>
                            )}
                        </Seccion>
                    )}
                    <Seccion titulo="Copias">
                        <p className="text-sm text-suave">{!usuario && 'Tus personajes solo están en este dispositivo. '}Guarda una copia de vez en cuando, con los de D&D y los de Dragon Ball: si borras los datos del navegador o cambias de móvil, se recuperan con Importar.</p>
                        <div className="grid grid-cols-2 gap-1.5 md:max-w-md">
                            <button type="button" onClick={guardaCopia} className={botonCls}>Guardar copia</button>
                            <Link to="/importar" className={enlaceCls}>Importar</Link>
                        </div>
                    </Seccion>
                </>
            )}
            {MUNDO === 'dragonball' && <SeccionesDelManual />}
            <Instalar />
            <Desplegable titulo="Sobre la aplicación" detalle={`Manual ${VERSION_MANUAL}`}>
                <p>{MANUAL.description}</p>
            </Desplegable>
        </Pagina>
    );
}

// Los dos apartados de la aplicación, con cuántos personajes hay en cada uno
function Mundos({ cambios }) {
    const [cuantos, setCuantos] = useState({});
    const [error, setError] = useState(false);
    useEffect(() => {
        lista().then((todos) => setCuantos(Object.fromEntries(Object.keys(MUNDOS).map((m) => [m, todos.filter((p) => mundoDe(p.manual) === m).length])))).catch(() => {});
    }, [cambios]);

    return (
        <nav aria-label="Apartados de The Forge">
            <div className="grid grid-cols-2 gap-1.5 md:max-w-md">
                {Object.entries(MUNDOS).map(([clave, { nombre }]) => (
                    <button key={clave} type="button" aria-current={clave === MUNDO ? 'page' : undefined} onClick={() => clave !== MUNDO && setError(!cambiaMundo(clave, '/'))}
                        className={`min-h-12 px-3 rounded-lg border text-sm font-semibold transition-colors ${clave === MUNDO ? 'border-acento-borde bg-acento-fondo text-acento' : 'border-borde bg-panel text-suave hover:border-acento-borde'}`}>
                        {nombre}{cuantos[clave] > 0 && <span className="ml-1.5 text-xs font-normal">{cuantos[clave]}</span>}
                    </button>
                ))}
            </div>
            {error && <p role="alert" className="mt-2 text-sm text-peligro">El navegador no deja guardar datos, así que no se puede cambiar de apartado. Suele pasar en modo privado.</p>}
        </nav>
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
