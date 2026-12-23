import { cajaCls, conSigno } from '../../utiles';
import { Seccion } from '../ui';

const GRADOS = [['○', 'sin competencia'], ['●', 'con competencia'], ['◆', 'con pericia']];
const filaCls = `${cajaCls} flex items-center gap-2 px-3 py-2 max-md:min-h-11 text-left text-sm hover:border-amber-700/60 transition-colors`;

export default function Habilidades({ ficha, tira }) {
    const listas = [['Competencias', ficha.competencias], ['Idiomas', ficha.idiomas], ['Sentidos', ficha.sentidos], ['Resistencias', ficha.resistencias]];

    return (
        <div className="space-y-5">
            <Seccion titulo="Tiradas de salvación">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {Object.entries(ficha.salvaciones).map(([siglas, s]) => (
                        <Fila key={siglas} nombre={s.nombre} grado={s.competente ? 1 : 0} bono={s.bono} onClick={() => tira(`Salvación de ${s.nombre}`, s.bono)} />
                    ))}
                </div>
            </Seccion>
            <Seccion titulo="Habilidades">
                <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-1.5">
                    {Object.entries(ficha.habilidades).map(([id, h]) => (
                        <Fila key={id} nombre={h.nombre} detalle={ficha.caracteristicas[h.caracteristica].nombre} grado={h.grado} bono={h.bono} onClick={() => tira(h.nombre, h.bono)} />
                    ))}
                </div>
                {ficha.ca.desventaja_sigilo && <p className="text-xs text-stone-500">Tu armadura da desventaja en Sigilo.</p>}
            </Seccion>
            {listas.filter(([, l]) => l.length).map(([titulo, lista]) => (
                <Seccion key={titulo} titulo={titulo}><p className="text-sm text-stone-300">{lista.join(', ')}</p></Seccion>
            ))}
        </div>
    );
}

function Fila({ nombre, detalle, grado, bono, onClick }) {
    return (
        <button type="button" onClick={onClick} className={filaCls}>
            <span aria-hidden="true" className={grado ? 'text-amber-500' : 'text-stone-600'}>{GRADOS[grado][0]}</span>
            <span className="sr-only">{GRADOS[grado][1]}</span>
            <span className="flex-1 min-w-0 text-stone-200">{nombre}{detalle && <span className="text-stone-500 text-xs"> · {detalle}</span>}</span>
            <span className="text-amber-500 font-medium">{conSigno(bono)}</span>
        </button>
    );
}
