import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { botonCls } from '../utiles';
import { PantallaCargando } from './ui';

export default function ProtectedRoute() {
    const { user, loading, sinConexion, fetchUser } = useAuth();

    if (loading) return <PantallaCargando>Cargando…</PantallaCargando>;
    if (sinConexion) return (
        <PantallaCargando>
            <span className="block mb-4 text-stone-300">No se pudo conectar con el servidor. Tu sesión sigue abierta.</span>
            <button type="button" onClick={fetchUser} className={botonCls}>Reintentar</button>
        </PantallaCargando>
    );
    if (!user) return <Navigate to="/login" replace />;
    // Outlet es un placeholder
    return <Outlet />;
}