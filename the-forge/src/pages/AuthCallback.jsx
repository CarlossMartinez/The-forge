import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PantallaCargando } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function AuthCallback() {
    // Esto es para pdoer hacer todo el 
    const navigate      = useNavigate();
    const { fetchUser } = useAuth(); // Importamos la funcion del auth

    useEffect(() => {
        // Esto lo he usador en el parlamento, pero con razor pages, URLSearchParams los cifra mejor
        const params = new URLSearchParams(window.location.search);
        const token  = params.get('token');
        const error  = params.get('error');

        // Si hay error o no hay token
        if (error || !token) {
            navigate('/login?error=true', { replace: true });
            return;
        }

        // Si todo va bien, guardamos el token y llevamos a dashboard
        localStorage.setItem('token', token);
        fetchUser().then(() => navigate('/dashboard', { replace: true }));
    }, []);

    return <PantallaCargando>Iniciando sesión…</PantallaCargando>;
}