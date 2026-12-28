import { Link } from 'react-router-dom';
import SelectorTema from '../../src/components/SelectorTema';
import { HAY_CUENTAS } from './nube';

const enlaceCls = 'inline-flex items-center min-h-11 px-3 text-sm text-suave hover:text-titulo transition-colors';

// Sustituye a src/components/NavBar/Navbar.jsx. Mide lo mismo (h-14): lo que se queda fijo debajo cuenta con ello
export default function Navbar() {
    return (
        <header className="sticky top-0 z-20 w-full bg-fondo/90 backdrop-blur border-b border-borde print:hidden">
            <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
                <Link to="/" className="inline-flex items-center min-h-11 font-serif text-lg font-bold uppercase tracking-wide text-acento">The Forge</Link>
                <nav className="flex items-center">
                    <Link to="/" className={enlaceCls}>Personajes</Link>
                    {HAY_CUENTAS && <Link to="/cuenta" className={enlaceCls}>Cuenta</Link>}
                    <SelectorTema />
                </nav>
            </div>
        </header>
    );
}
