import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PantallaCargando } from './ui';

export default function ProtectedRoute() {
    const { user, loading } = useAuth();

    if (loading) return <PantallaCargando>Cargando…</PantallaCargando>;
    if (!user) return <Navigate to="/login" replace />;
    // Outlet es un placeholder
    return <Outlet />;
}