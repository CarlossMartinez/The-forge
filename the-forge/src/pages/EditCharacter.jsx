import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api';
import DetallesForm from '../components/Characters/DetallesForm';
import { Aviso, BarraAcciones, Campo, Opcion, Pagina, Seccion } from '../components/ui';
import { terminosDe } from '../terminos';
import { botonCls, botonPrincipalCls, inputCls, primerError, selectCls } from '../utiles';

export default function EditCharacter() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [datos, setDatos] = useState(null);
    const [opciones, setOpciones] = useState(null);
    const [error, setError] = useState('');
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        api.get(`/characters/${id}`)
            .then((r) => Promise.all([r.data.character, api.get('/creacion', { params: { apartado: r.data.character.apartado } })]))
            .then(([pj, creacion]) => {
                setOpciones(creacion.data);
                setDatos({
                    apartado: pj.apartado, name: pj.name, alignment: pj.alignment, image: pj.image ?? '', description: pj.description ?? '', detalles: pj.detalles,
                    race_id: pj.race?.id ?? '', subrace_id: pj.subrace?.id ?? '', background_id: pj.background?.id ?? '',
                    actuales: { raza: pj.race, subraza: pj.subrace, trasfondo: pj.background },
                    experience: pj.experience ?? 0, ac_manual: pj.ac_manual ?? '', hp_max: pj.hp_max, suma_origen: pj.suma_origen,
                    stats: Object.fromEntries(Object.entries(pj.ficha.caracteristicas).filter(([, c]) => c.id).map(([siglas, c]) => [siglas, { id: c.id, nombre: c.nombre, value: c.base }])),
                    inicial: JSON.stringify(Object.values(pj.ficha.caracteristicas).filter((c) => c.id).map((c) => c.base)), hpInicial: pj.hp_max,
                });
            })
            .catch((e) => setError(primerError(e)));
    }, [id]);

    if (!datos) return <Pagina ancho="max-w-3xl">{error ? <Aviso tono="error">{error}</Aviso> : <p className="text-tenue text-sm text-center py-24">Cargando…</p>}</Pagina>;

    const T = terminosDe(datos.apartado);
    const cambia = (campos) => setDatos((d) => ({ ...d, ...campos }));
    // Lo que ya tenía se conserva en la lista aunque su manual ya no esté activo
    const con = (lista, actual) => (actual && !lista.some((o) => o.id === actual.id) ? [actual, ...lista] : lista);
    const razas = con(opciones.razas, datos.actuales.raza);
    const subrazas = con(razas.find((r) => r.id === datos.race_id)?.subrazas ?? [], datos.race_id === datos.actuales.raza?.id ? datos.actuales.subraza : null);
    const trasfondos = con(opciones.trasfondos, datos.actuales.trasfondo);
    const comun = { ninguna: T.ninguna, conManual: opciones.manuales.length > 1 };
    const id_ = (valor) => (valor === '' ? '' : Number(valor));

    async function guarda(e) {
        e.preventDefault();
        setGuardando(true);
        setError('');
        const valores = Object.values(datos.stats);
        try {
            await api.put(`/characters/${id}`, {
                name: datos.name.trim(), alignment: datos.alignment, image: datos.image || null, description: datos.description || null, detalles: datos.detalles,
                race_id: datos.race_id || null, subrace_id: datos.subrace_id || null, background_id: datos.background_id || null,
                experience: Number(datos.experience) || 0, ac_manual: datos.ac_manual === '' ? null : Number(datos.ac_manual), suma_origen: datos.suma_origen,
                // Solo si se han tocado: cambiar las características recalcula también los puntos de golpe
                ...(JSON.stringify(valores.map((s) => s.value)) !== datos.inicial ? { stats: valores.map((s) => ({ id: s.id, value: Number(s.value) })) } : {}),
            });
            if (Number(datos.hp_max) !== datos.hpInicial) await api.put(`/characters/${id}`, { hp_max: Number(datos.hp_max) });
            navigate(`/Personaje/${id}`, { replace: true });
        } catch (err) {
            setError(primerError(err));
            setGuardando(false);
        }
    }

    return (
        <Pagina ancho="max-w-3xl" barra>
            <h1 className="text-2xl font-bold text-titulo">Editar a {datos.name}</h1>
            <form onSubmit={guarda}>
                <fieldset disabled={guardando} className="space-y-6">
                    <DetallesForm datos={datos} apartado={datos.apartado} onCambia={cambia} />
                    <Seccion titulo="Origen">
                        <div className="grid min-[480px]:grid-cols-3 gap-3">
                            <Lista {...comun} etiqueta={T.raza} valor={datos.race_id} lista={razas} onCambia={(v) => cambia({ race_id: id_(v), subrace_id: '' })} />
                            <Lista {...comun} etiqueta={T.subraza} valor={datos.subrace_id} lista={subrazas} onCambia={(v) => cambia({ subrace_id: id_(v) })} />
                            <Lista {...comun} etiqueta="Trasfondo" valor={datos.background_id} lista={trasfondos} onCambia={(v) => cambia({ background_id: id_(v) })} />
                        </div>
                        <Opcion tipo="checkbox" marcada={datos.suma_origen} onChange={() => cambia({ suma_origen: !datos.suma_origen })} titulo={T.sumaOrigen}
                            descripcion="Déjalo sin marcar si las características de abajo ya los llevan sumados, como en los personajes creados antes." />
                    </Seccion>
                    <Seccion titulo="Características sin bonos">
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                            {Object.entries(datos.stats).map(([siglas, s]) => (
                                <Campo key={siglas} etiqueta={s.nombre}>
                                    <input type="number" required min={1} max={30} value={s.value} onChange={(e) => cambia({ stats: { ...datos.stats, [siglas]: { ...s, value: e.target.value === '' ? '' : Number(e.target.value) } } })} className={inputCls} />
                                </Campo>
                            ))}
                        </div>
                    </Seccion>
                    <Seccion titulo="Ajustes a mano">
                        <div className="grid min-[480px]:grid-cols-3 gap-3">
                            <Campo etiqueta="Experiencia"><input type="number" min={0} value={datos.experience} onChange={(e) => cambia({ experience: e.target.value })} className={inputCls} /></Campo>
                            <Campo etiqueta="PG máximos (sin los de los rasgos)"><input type="number" required min={1} value={datos.hp_max} onChange={(e) => cambia({ hp_max: e.target.value })} className={inputCls} /></Campo>
                            <Campo etiqueta="CA fija (vacía: se calcula)"><input type="number" min={0} max={50} value={datos.ac_manual} onChange={(e) => cambia({ ac_manual: e.target.value })} className={inputCls} /></Campo>
                        </div>
                    </Seccion>
                    {error && <Aviso tono="error">{error}</Aviso>}
                    <BarraAcciones>
                        <button type="button" onClick={() => navigate(-1)} className={botonCls}>Cancelar</button>
                        <button type="submit" className={botonPrincipalCls}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
                    </BarraAcciones>
                </fieldset>
            </form>
        </Pagina>
    );
}

function Lista({ etiqueta, ninguna, conManual, valor, lista, onCambia }) {
    return (
        <Campo etiqueta={etiqueta}>
            <select value={valor} onChange={(e) => onCambia(e.target.value)} className={selectCls}>
                <option value="">{ninguna}</option>
                {lista.map((o) => <option key={o.id} value={o.id}>{o.name}{conManual && ` (${o.manual_code})`}</option>)}
            </select>
        </Campo>
    );
}
