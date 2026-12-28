import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api';
// Context es para pasarle los datos que todos los componentes necesitarán
// En mi caso como necesito los users, lo hare desde aqui.

const AuthContext = createContext(null);

// El authProvider será lo que pase los datos
export function AuthProvider({ children }) {
    const [user, setUser]       = useState(null);
    const [loading, setLoading] = useState(true);
    // Hay sesión, pero el servidor no contesta
    const [sinConexion, setSinConexion] = useState(false);

    useEffect(() => {
        // Miramos si hay token o no 
        const token = localStorage.getItem('token');
        if (token) {
            fetchUser();
        } else {
            setLoading(false);
        }
    }, []);

    const fetchUser = async () => {
        setSinConexion(false);
        try {
            const res = await api.get('/user');
            setUser(res.data);
            return true;
        } catch (e) {
            setUser(null);
            // Un corte de red o un fallo del servidor no cierra la sesión; un token que no vale sí (ver api.js)
            if (!e.response || e.response.status >= 500) setSinConexion(true);
            else localStorage.removeItem('token');
            return false;
        } finally {
            setLoading(false);
        }
    };

    // proveedor: 'google' o 'github'
    const login = async (proveedor) => {
        const res = await api.get(`/auth/${proveedor}`);
        window.location.href = res.data.url;
    };

    const logout = async () => {
        try {
            await api.post('/logout');
        } finally {
            localStorage.removeItem('token');
            // Con esto limpiamos todos los headers
            if (api.defaults && api.defaults.headers && api.defaults.headers.Authorization) {
                delete api.defaults.headers.Authorization;
            }
            setUser(null);
        }
    };

    return (
        <AuthContext.Provider value={{ user, loading, sinConexion, login, logout, fetchUser }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}