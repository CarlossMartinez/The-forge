import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import SelectorTema from '../components/SelectorTema';
import { Aviso } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function Login() {
    const { user, loginWithGithub } = useAuth();
    const [params] = useSearchParams();
    const [entrando, setEntrando] = useState(false);
    const [error, setError] = useState(params.get('error') ? 'No se ha podido iniciar sesión. Inténtalo de nuevo.' : '');

    async function entra() {
        setEntrando(true);
        setError('');
        try {
            await loginWithGithub();
        } catch {
            setError('No se pudo conectar con el servidor. Inténtalo dentro de un momento.');
            setEntrando(false);
        }
    }

    if (user) return <Navigate to="/dashboard" replace />;

    return (
        <div className="flex items-center justify-center min-h-screen bg-fondo text-texto px-4 antialiased">
            <div className="fixed top-2 right-2"><SelectorTema /></div>
            <div className="w-full max-w-sm text-center bg-panel border border-borde rounded-xl p-8 shadow-2xl">
                <h1 className="text-2xl font-bold text-titulo tracking-wide uppercase font-serif">The Forge</h1>
                <p className="text-suave text-xs mt-2 mb-8 max-w-[260px] mx-auto leading-relaxed">
                    Inicia sesión para crear a tu próximo aventurero
                </p>

                <button
                    type="button"
                    onClick={entra}
                    disabled={entrando}
                    className="w-full flex items-center justify-center gap-3 bg-campo border border-acento-borde hover:border-acento text-acento hover:text-acento-vivo font-medium text-xs uppercase tracking-wider px-5 py-3.5 rounded-lg hover:bg-acento-fondo transition shadow-lg active:scale-[0.98] disabled:opacity-50"
                >
                    {/* Icono de GitHub SVG */}
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                        <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
                    </svg>
                    <span>{entrando ? 'Redirigiendo…' : 'Continuar con GitHub'}</span>
                </button>
                {error && <div className="mt-5 text-left"><Aviso tono="error">{error}</Aviso></div>}
            </div>
        </div>
    );
}