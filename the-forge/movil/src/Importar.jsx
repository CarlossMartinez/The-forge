import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Aviso, BarraAcciones, Campo, Dato, Pagina, Seccion } from '../../src/components/ui';
import { botonCls, botonPrincipalCls, cajaCls, inputCls, nombreClases } from '../../src/utiles';
import { anade, lista, protege } from './almacen';
import { codigoEn, comparaVersiones, CopiaNoValida, leeArchivo, leeCodigo, MAXIMO_ARCHIVO } from './compartir';
import { copiaTexto } from './entrega';
import { esIOS, instalada } from './instalacion';
import { cambiaMundo, dejaPorLeer, MUNDO, MUNDOS, recogePorLeer } from './mundo';
import { VERSION_MANUAL } from './reglas/manual';
import { paraPantalla } from './reglas/personaje';

const motivo = (e) => (e instanceof CopiaNoValida ? e.message : 'No se ha podido leer esta copia.');

// Con código, lo que trae un enlace o un QR. Sin él, deja pegar un enlace o abrir un archivo
export default function Importar() {
    const { codigo } = useParams();
    const navigate = useNavigate();
    const [copias, setCopias] = useState(null);
    // Los del archivo que son del otro apartado: { texto, cuantos, mundo }
    const [otros, setOtros] = useState(null);
    const [mios, setMios] = useState([]);
    const [error, setError] = useState('');
    const [texto, setTexto] = useState('');
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        let vigente = true;
        lista().then((todos) => { if (vigente) setMios(todos.map((p) => p.name)); }).catch(() => {});
        if (codigo) {
            leeCodigo(codigo).then((copia) => {
                if (!vigente) return;
                if (!copia.mundo) setCopias([copia]);
                else if (!cambiaMundo(copia.mundo, `/importar/${codigo}`)) setError(`Este personaje es de ${MUNDOS[copia.mundo].nombre}. Pasa a ese apartado y abre otra vez el enlace.`);
            }).catch((e) => { if (vigente) setError(motivo(e)); });
        }
        return () => { vigente = false; };
    }, [codigo]);

    // Lo que quedaba por leer de un archivo al venir del otro apartado
    useEffect(() => {
        const pendiente = codigo ? null : recogePorLeer();
        if (pendiente) abreTexto(pendiente, true);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- se recoge una sola vez, al entrar
    }, [codigo]);

    // seguido: ya se ha guardado lo del otro apartado y solo falta lo de este
    function abreTexto(contenido, seguido) {
        try {
            const leidas = leeArchivo(contenido);
            const deAqui = leidas.filter((c) => !c.mundo);
            const deOtro = leidas.filter((c) => c.mundo);
            if (!deAqui.length) {
                pasaAlOtro(contenido, deOtro[0].mundo);
                return;
            }
            setCopias(deAqui);
            setOtros(deOtro.length && !seguido ? { contenido, cuantos: deOtro.length, mundo: deOtro[0].mundo } : null);
        } catch (e) {
            setError(motivo(e));
        }
    }

    function pasaAlOtro(contenido, mundo) {
        if (dejaPorLeer(contenido) && cambiaMundo(mundo, '/importar')) return true;
        setError(`Este archivo tiene personajes de ${MUNDOS[mundo].nombre}. Pasa a ese apartado y ábrelo allí.`);
        return false;
    }

    function abreEnlace(e) {
        e.preventDefault();
        const encontrado = codigoEn(texto);
        if (encontrado) navigate(`/importar/${encontrado}`);
        else setError('Ese texto no lleva ningún enlace de personaje. Cópialo entero, desde https hasta el final.');
    }

    async function abreArchivo(e) {
        const [archivo] = e.target.files;
        e.target.value = '';
        if (!archivo) return;
        setError('');
        try {
            if (archivo.size > MAXIMO_ARCHIVO) throw new CopiaNoValida('Este archivo es demasiado grande.');
            abreTexto(await archivo.text());
        } catch (err) {
            setError(motivo(err));
        }
    }

    async function guarda() {
        setGuardando(true);
        setError('');
        try {
            const ids = await anade(copias.map((c) => c.personaje));
            protege();
            if (otros && pasaAlOtro(otros.contenido, otros.mundo)) return;
            navigate(ids.length === 1 ? `/Personaje/${ids[0]}` : '/', { replace: true });
        } catch {
            setError('No se ha podido guardar en este dispositivo. Comprueba que queda espacio.');
            setGuardando(false);
        }
    }

    if (copias) {
        return (
            <Pagina barra>
                <h1 className="text-2xl font-bold text-titulo">{copias.length === 1 ? 'Te han enviado un personaje' : `${copias.length} personajes en el archivo`}</h1>
                {codigo && esIOS() && !instalada() && <EnIPhone />}
                {otros && <Aviso>Aquí ves los de {MUNDOS[MUNDO].nombre}. El archivo lleva además {otros.cuantos} de {MUNDOS[otros.mundo].nombre}: al guardar estos, podrás guardar los otros.</Aviso>}
                <AvisosDeVersion copias={copias} />
                {copias.map((c, i) => <Copia key={i} personaje={c.personaje} repetido={mios.includes(c.personaje.name)} sola={copias.length === 1} />)}
                <p className="text-sm text-suave">Se {copias.length === 1 ? 'guarda como un personaje nuevo' : 'guardan como personajes nuevos'} en este dispositivo. No cambia ninguno de los que ya tienes.</p>
                {error && <Aviso tono="error">{error}</Aviso>}
                <BarraAcciones>
                    <Link to="/" className={`${botonCls} hover:border-acento-borde`}>No guardar</Link>
                    <button type="button" disabled={guardando} onClick={guarda} className={botonPrincipalCls}>{guardando ? 'Guardando…' : copias.length === 1 ? 'Guardar personaje' : 'Guardar todos'}</button>
                </BarraAcciones>
            </Pagina>
        );
    }

    return (
        <Pagina>
            <h1 className="text-2xl font-bold text-titulo">Importar un personaje</h1>
            {error && <Aviso tono="error">{error}</Aviso>}
            {codigo && !error && <p className="text-tenue text-sm text-center py-24">Abriendo el personaje…</p>}
            {(!codigo || error) && (
                <>
                    <Seccion titulo="Desde un enlace">
                        <form onSubmit={abreEnlace} className="space-y-2">
                            <Campo etiqueta="Pega aquí el enlace que te han enviado">
                                <textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} className={`${inputCls} break-all`} />
                            </Campo>
                            <button type="submit" disabled={!texto.trim()} className={`${botonPrincipalCls} max-md:w-full`}>Abrir enlace</button>
                        </form>
                    </Seccion>
                    <Seccion titulo="Desde un archivo">
                        <p className="text-sm text-suave">Un personaje guardado en un archivo o una copia de seguridad.</p>
                        <label className={`${botonCls} max-md:w-full cursor-pointer hover:border-acento-borde has-focus-visible:border-acento`}>
                            Elegir archivo
                            {/* Sin filtrar por tipo: algunos móviles no reconocen los .json y no dejarían elegirlos */}
                            <input type="file" onChange={abreArchivo} className="sr-only" />
                        </label>
                    </Seccion>
                    <Seccion titulo="Desde un código QR">
                        <p className="text-sm text-suave">Abre la cámara del móvil, apunta al código y toca el enlace que aparece.</p>
                    </Seccion>
                </>
            )}
        </Pagina>
    );
}

function AvisosDeVersion({ copias }) {
    const distintas = [...new Set(copias.map((c) => c.manual).filter((v) => v !== VERSION_MANUAL))];
    const perdidos = copias.reduce((total, c) => total + c.perdidos, 0);
    const masNueva = distintas.some((v) => v && comparaVersiones(v, VERSION_MANUAL) > 0);
    if (!distintas.length && !perdidos) return null;
    return (
        <Aviso>
            {distintas.length > 0 && (
                <p>
                    {distintas.includes(null) ? 'No se sabe con qué versión del manual se hizo' : `Se hizo con el manual ${distintas.join(' y ')}`} y tú tienes el {VERSION_MANUAL}. Algún número puede cambiar.
                    {masNueva && ' Si actualizas la aplicación antes de guardarlo, saldrá igual que el original.'}
                </p>
            )}
            {perdidos > 0 && <p>{perdidos === 1 ? 'Una cosa que llevaba no está' : `${perdidos} cosas que llevaba no están`} en tu manual y se {perdidos === 1 ? 'queda' : 'quedan'} fuera.</p>}
        </Aviso>
    );
}

// En iPhone los enlaces se abren en Safari, que no comparte los personajes con la aplicación instalada
function EnIPhone() {
    const [copiado, setCopiado] = useState(false);
    return (
        <Aviso>
            <p>¿Tienes la aplicación en la pantalla de inicio? En iPhone guarda sus personajes aparte de Safari. Copia el enlace, ábrela y pégalo en Importar.</p>
            <button type="button" onClick={async () => setCopiado(await copiaTexto(window.location.href))} className={`${botonCls} mt-2`}>{copiado ? 'Copiado' : 'Copiar enlace'}</button>
        </Aviso>
    );
}

function Copia({ personaje, repetido, sola }) {
    const pj = paraPantalla(personaje);
    return (
        <section className={`${cajaCls} p-4 space-y-3`}>
            <div>
                <h2 className="text-lg font-bold text-titulo break-words">{pj.name}</h2>
                <p className="text-sm text-suave">{[nombreClases(pj), pj.subclass_name].filter(Boolean).join(' · ')}</p>
                <p className="text-sm text-tenue">{[pj.subrace_name ?? pj.race?.name, pj.background?.name].filter(Boolean).join(' · ')}</p>
            </div>
            {sola && (
                <>
                    <div className="grid grid-cols-3 gap-1.5">
                        <Dato nombre="PG" valor={`${pj.hp_current}/${pj.ficha.hp_max}`} />
                        <Dato nombre="CA" valor={pj.ficha.ca.total} />
                        <Dato nombre="Nivel" valor={pj.level} />
                    </div>
                    {pj.description && <p className="text-sm text-texto line-clamp-6">{pj.description}</p>}
                </>
            )}
            {repetido && <p className="text-sm text-alerta">Ya tienes un personaje con este nombre. Se guardará aparte.</p>}
        </section>
    );
}
