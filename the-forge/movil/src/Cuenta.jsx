import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Aviso, Pagina, Seccion } from '../../src/components/ui';
import { botonCls, botonPrincipalCls, cajaCls } from '../../src/utiles';
import { anadeAjenos, borraCuenta, conecta, entraConGoogle, guarda, HAY_CUENTAS, motivo, sal, useNube } from './nube';

const cuantos = (n) => (n === 1 ? 'un personaje' : `${n} personajes`);

// En una línea, si lo de aquí está en la cuenta
export function EstadoDeCuenta() {
    const { usuario, guardando, pendientes, error } = useNube();
    if (!usuario) return null;
    if (error) return <Aviso tono="error">{error}</Aviso>;
    return <p role="status" className="text-sm text-suave">{guardando || pendientes ? 'Guardando en tu cuenta…' : 'Todo guardado en tu cuenta.'}</p>;
}

export default function Cuenta() {
    const { usuario } = useNube();
    const [error, setError] = useState('');
    // Firebase se carga al entrar aquí, no al pulsar: si no, el móvil bloquea la ventana de Google
    useEffect(() => { if (HAY_CUENTAS) conecta().catch((e) => setError(motivo(e))); }, []);

    if (!HAY_CUENTAS) return <Navigate to="/" replace />;
    return (
        <Pagina>
            <h1 className="text-2xl font-bold text-titulo">Tu cuenta</h1>
            {error && <Aviso tono="error">{error}</Aviso>}
            {usuario === undefined && <p role="status" className="text-sm text-suave">Comprobando tu cuenta…</p>}
            {usuario === null && <Entrar />}
            {usuario && <Dentro />}
        </Pagina>
    );
}

function Entrar() {
    const [ocupado, setOcupado] = useState(false);
    const [error, setError] = useState('');

    async function entra() {
        setOcupado(true);
        setError('');
        try {
            await entraConGoogle();
        } catch (e) {
            setError(motivo(e));
        }
        setOcupado(false);
    }

    return (
        <div className={`${cajaCls} p-4 space-y-4`}>
            <p className="text-sm text-suave">Con tu cuenta de Google, tus personajes se guardan también en la nube y los tienes en todos tus dispositivos. Al entrar se suben los que ya tengas en este. Es opcional: sin ella, la aplicación funciona igual.</p>
            {error && <Aviso tono="error">{error}</Aviso>}
            <button type="button" disabled={ocupado} onClick={entra} className={`${botonPrincipalCls} w-full`}>Entrar con Google</button>
        </div>
    );
}

function Dentro() {
    const { usuario, guardando, ajenos } = useNube();
    const [ocupado, setOcupado] = useState(false);
    const [borrando, setBorrando] = useState(false);
    const [error, setError] = useState('');

    // hace devuelve false si no se ha podido, y entonces se enseña porQueNo
    async function intenta(hace, porQueNo) {
        setOcupado(true);
        setError('');
        try {
            if (await hace() === false) setError(porQueNo);
        } catch (e) {
            setError(motivo(e));
        }
        setOcupado(false);
    }

    return (
        <>
            <div className={`${cajaCls} p-4 space-y-3`}>
                <p className="text-sm text-texto break-words">Has entrado como <b className="text-titulo">{usuario.correo}</b></p>
                <EstadoDeCuenta />
                <div className="grid grid-cols-2 gap-1.5">
                    <Link to="/" className={`${botonCls} hover:border-acento-borde`}>Ver personajes</Link>
                    <button type="button" disabled={guardando} onClick={guarda} className={botonCls}>Guardar ahora</button>
                </div>
            </div>
            {ajenos > 0 && (
                <Aviso>
                    <p>Hay {cuantos(ajenos)} en este dispositivo de otra cuenta. No se {ajenos === 1 ? 'guarda' : 'guardan'} en esta.</p>
                    <button type="button" disabled={ocupado} onClick={() => intenta(anadeAjenos)} className={`${botonCls} mt-2`}>Guardarlos también en esta</button>
                </Aviso>
            )}
            {error && <Aviso tono="error">{error}</Aviso>}
            <Seccion titulo="Salir">
                <p className="text-sm text-suave">Si sales, tus personajes se quedan también en este dispositivo. Si no es tuyo, quítalos al salir: en tu cuenta siguen.</p>
                <div className="grid grid-cols-2 gap-1.5">
                    <button type="button" disabled={ocupado} onClick={() => intenta(() => sal(false))} className={botonCls}>Salir</button>
                    <button type="button" disabled={ocupado} onClick={() => intenta(() => sal(true), 'Aún no está todo guardado en tu cuenta. Inténtalo cuando tengas conexión.')} className={botonCls}>Salir y quitarlos</button>
                </div>
            </Seccion>
            <Seccion titulo="Borrar la cuenta">
                {borrando ? (
                    <div className={`${cajaCls} p-4 space-y-3 text-sm text-suave`}>
                        <p>Se borran tu cuenta y los personajes que hay en la nube, y no se pueden recuperar. Los de este dispositivo se quedan.</p>
                        <div className="grid grid-cols-2 gap-1.5">
                            <button type="button" disabled={ocupado} onClick={() => setBorrando(false)} className={botonCls}>Cancelar</button>
                            <button type="button" disabled={ocupado} onClick={() => intenta(borraCuenta, 'Por seguridad, sal, vuelve a entrar y bórrala justo después.')} className={`${botonCls} !border-peligro-borde text-peligro`}>Borrar mi cuenta</button>
                        </div>
                    </div>
                ) : <button type="button" onClick={() => setBorrando(true)} className={botonCls}>Borrar la cuenta…</button>}
            </Seccion>
        </>
    );
}
