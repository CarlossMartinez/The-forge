import { Link } from 'react-router-dom';
import { Seccion } from '../components/ui';
import { cajaCls } from '../utiles';
import { SECCIONES } from './apartados';

export default function SeccionesDelManual() {
    return (
        <Seccion titulo="El manual">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {SECCIONES.map((s) => (
                    <Link key={s.clave} to={`/dragon-ball/manual/${s.clave}`} className={`${cajaCls} px-3 py-3 min-h-16 hover:border-acento-borde transition-colors`}>
                        <span className="block text-sm font-semibold text-titulo">{s.nombre}</span>
                        <span className="block text-xs text-suave mt-0.5">{s.resumen}</span>
                    </Link>
                ))}
            </div>
        </Seccion>
    );
}
