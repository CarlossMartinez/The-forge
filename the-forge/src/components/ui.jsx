import Navbar from './NavBar/Navbar';
import { cajaCls } from '../utiles';

// barra: la página tiene algo fijo abajo en el móvil (BarraAcciones) y hay que dejarle sitio
export function Pagina({ ancho = 'max-w-xl', barra, children }) {
    return (
        <div className="min-h-screen bg-fondo text-texto antialiased">
            <Navbar />
            <main className={`${ancho} mx-auto p-4 space-y-5 ${barra ? 'pb-12 max-md:pb-32' : 'pb-12'}`}>{children}</main>
        </div>
    );
}

// Pantalla completa mientras se comprueba la sesión, cuando aún no hay barra de navegación
export function PantallaCargando({ children }) {
    return (
        <div role="status" className="min-h-screen bg-fondo flex items-center justify-center px-4 antialiased">
            <div className="text-tenue text-sm text-center">{children}</div>
        </div>
    );
}

// Los botones de avanzar o guardar: en el móvil van fijos abajo, al alcance del pulgar
// nota: por qué no se puede avanzar o qué falta, junto a los botones
export function BarraAcciones({ nota, children }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:bg-fondo max-md:border-t max-md:border-borde max-md:px-4 max-md:pt-2 max-md:pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
            {nota && <p role="status" className="basis-full text-xs max-md:text-sm text-suave text-right">{nota}</p>}
            {children}
        </div>
    );
}

export function Seccion({ titulo, extra, children }) {
    return (
        <section className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold text-titulo">{titulo}</h2>
                {extra}
            </div>
            {children}
        </section>
    );
}

export function Opcion({ tipo, name, marcada, disabled, onChange, titulo, detalle, descripcion, children }) {
    return (
        <div className={`rounded-lg border transition-colors ${marcada ? 'border-acento-borde bg-acento-fondo' : 'border-borde bg-panel'} ${disabled ? 'opacity-40' : 'hover:border-acento-borde'}`}>
            <label className={`flex items-start gap-3 px-3 py-2 max-md:min-h-12 max-md:py-3 ${disabled ? '' : 'cursor-pointer'}`}>
                <input type={tipo} name={name} checked={marcada} disabled={disabled} onChange={onChange} className="accent-acento mt-1 shrink-0 max-md:mt-0.5 max-md:w-5 max-md:h-5" />
                <span className="min-w-0">
                    <span className="text-texto text-sm font-medium">{titulo}</span>
                    <wbr />{detalle && <span className="text-tenue text-xs ml-2">{detalle}</span>}
                    {descripcion && <span className="block text-suave text-xs max-md:text-sm mt-0.5 leading-relaxed">{descripcion}</span>}
                </span>
            </label>
            {children}
        </div>
    );
}

export function BotonPunto({ etiqueta, children, ...props }) {
    return (
        <button type="button" aria-label={etiqueta} {...props}
            className="w-8 h-8 max-md:w-11 max-md:h-11 max-md:text-lg shrink-0 rounded bg-campo border border-borde-fuerte text-texto font-bold text-sm enabled:hover:border-acento-borde disabled:opacity-30 transition-colors">
            {children}
        </button>
    );
}

export function Aviso({ tono, children }) {
    const color = tono === 'error' ? 'border-peligro-borde bg-peligro-fondo text-peligro' : 'border-acento-borde bg-acento-fondo text-texto';
    return <div role={tono === 'error' ? 'alert' : undefined} className={`rounded border px-3 py-2 text-xs leading-relaxed ${color}`}>{children}</div>;
}

export function Campo({ etiqueta, children }) {
    return (
        <label className="block space-y-1">
            <span className="text-xs text-tenue">{etiqueta}</span>
            {children}
        </label>
    );
}

// corto: nombre que cabe cuando en el móvil van seis en una fila
export function Dato({ nombre, corto, valor, detalle }) {
    return (
        <div className={`${cajaCls} px-2 max-md:px-0.5 py-2 text-center h-full`}>
            <p className="text-[11px] text-tenue md:uppercase md:tracking-wider">
                {corto ? <><span className="md:hidden">{corto}</span><span className="max-md:hidden">{nombre}</span></> : nombre}
            </p>
            <p className="text-lg font-bold text-titulo">{valor}</p>
            {detalle && <p className="text-[11px] text-tenue">{detalle}</p>}
        </div>
    );
}

// Cuántos lleva de un máximo (null: sin límite). Avisa cuando se pasa
export function Cupo({ nombre, lleva, maximo, detalle }) {
    const pasado = maximo !== null && lleva > maximo;
    const lleno = maximo !== null && lleva === maximo;
    return (
        <div className={`${cajaCls} px-3 py-2 ${pasado ? '!border-alerta' : ''}`}>
            <p className="flex items-baseline justify-between gap-2 text-xs text-suave">
                <span className="min-w-0">{nombre}</span>
                <span className="shrink-0"><b className={`text-sm ${pasado ? 'text-alerta' : lleno ? 'text-acento' : 'text-titulo'}`}>{lleva}</b>{maximo !== null && ` de ${maximo}`}</span>
            </p>
            {maximo > 0 && <div aria-hidden="true" className="mt-1.5 h-1 rounded bg-realce overflow-hidden"><div className={`h-full ${pasado ? 'bg-alerta' : 'bg-acento-solido'}`} style={{ width: `${Math.min(100, (lleva / maximo) * 100)}%` }} /></div>}
            {detalle && <p className="mt-1 text-[11px] text-tenue">{detalle}</p>}
        </div>
    );
}

// Un botón que tira dados: qué es y lo que se tira
export function BotonTirada({ nombre, valor, etiqueta, onClick }) {
    return (
        <button type="button" aria-label={etiqueta} onClick={onClick}
            className="min-w-14 max-md:min-w-16 max-md:min-h-12 px-2.5 py-1 rounded bg-campo border border-borde-fuerte hover:border-acento active:bg-acento-fondo text-center transition-colors">
            <span className="block text-[11px] leading-tight text-tenue">{nombre}</span>
            <span className="block text-sm font-medium leading-tight text-acento">{valor}</span>
        </button>
    );
}

// Texto que se abre al pulsar: rasgos, conjuros... Con pie, lo que siempre se ve debajo
export function Desplegable({ titulo, detalle, abierto, pie, children }) {
    if (pie) {
        return (
            <div className={cajaCls}>
                <Detalles {...{ titulo, detalle, abierto, children }} />
                <div className="px-3 pb-3">{pie}</div>
            </div>
        );
    }
    return <Detalles {...{ titulo, detalle, abierto, children }} className={cajaCls} />;
}

function Detalles({ titulo, detalle, abierto, className = '', children }) {
    return (
        <details open={abierto} className={`${className} group`}>
            <summary className="px-3 py-2 max-md:py-3 cursor-pointer text-sm text-texto font-medium">
                {titulo}{detalle && <span className="text-tenue text-xs font-normal ml-2">{detalle}</span>}
            </summary>
            <div className="px-3 pb-3 text-xs max-md:text-sm text-suave leading-relaxed whitespace-pre-line">{children}</div>
        </details>
    );
}
