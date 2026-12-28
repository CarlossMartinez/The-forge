import { terminosDe } from '../../terminos';
import { ALINEAMIENTOS, inputCls, selectCls } from '../../utiles';
import { Campo } from '../ui';

// Nombre, imagen y textos libres. Lo usan el creador y la edición
export default function DetallesForm({ datos, apartado, onCambia }) {
    const detalle = (clave, valor) => onCambia({ detalles: { ...datos.detalles, [clave]: valor } });

    return (
        <div className="space-y-3">
            <Campo etiqueta="Nombre">
                <input required maxLength={50} value={datos.name} onChange={(e) => onCambia({ name: e.target.value })} className={inputCls} />
            </Campo>
            <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-3">
                <Campo etiqueta="Alineamiento">
                    <select value={datos.alignment} onChange={(e) => onCambia({ alignment: e.target.value })} className={selectCls}>
                        {!ALINEAMIENTOS.includes(datos.alignment) && <option>{datos.alignment}</option>}
                        {ALINEAMIENTOS.map((a) => <option key={a}>{a}</option>)}
                    </select>
                </Campo>
                <Campo etiqueta="Dirección de la imagen (opcional)">
                    <input type="url" maxLength={255} placeholder="https://…" value={datos.image} onChange={(e) => onCambia({ image: e.target.value })} className={inputCls} />
                </Campo>
            </div>
            <Campo etiqueta="Resumen (opcional)">
                <textarea rows={2} maxLength={1000} value={datos.description} onChange={(e) => onCambia({ description: e.target.value })} className={inputCls} />
            </Campo>
            <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-3">
                {terminosDe(apartado).detalles.map(([clave, nombre]) => (
                    <div key={clave} className={['historia', 'notas'].includes(clave) ? 'min-[480px]:col-span-2' : ''}>
                        <Campo etiqueta={clave === 'notas' ? 'Notas (no se ven al compartir)' : nombre}>
                            <textarea rows={clave === 'historia' ? 5 : 2} value={datos.detalles[clave] ?? ''} onChange={(e) => detalle(clave, e.target.value)} className={inputCls} />
                        </Campo>
                    </div>
                ))}
            </div>
        </div>
    );
}
