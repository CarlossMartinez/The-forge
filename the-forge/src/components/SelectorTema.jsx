import { useState } from 'react';

// El tema lo aplica public/tema.js. Aquí solo se elige: vacío es «como el sistema»
export default function SelectorTema() {
    const [tema, setTema] = useState(localStorage.getItem('tema') ?? '');

    function cambia(elegido) {
        if (elegido) localStorage.setItem('tema', elegido);
        else localStorage.removeItem('tema');
        window.aplicaTema();
        setTema(elegido);
    }

    // El desplegable va encima del icono, transparente: así se abre el del propio móvil
    return (
        <span className="relative inline-flex items-center justify-center w-9 h-9 max-md:w-11 max-md:h-11 shrink-0 rounded-lg text-suave hover:bg-realce hover:text-titulo has-focus-visible:outline-2 has-focus-visible:outline-acento transition-colors">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round">
                <path className="tema-oscuro:hidden" d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                <path className="tema-claro:hidden" d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
            </svg>
            <select aria-label="Modo de color" title="Modo de color" value={tema} onChange={(e) => cambia(e.target.value)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-base bg-panel text-texto">
                <option value="">Como el sistema</option>
                <option value="claro">Claro</option>
                <option value="oscuro">Oscuro</option>
            </select>
        </span>
    );
}
