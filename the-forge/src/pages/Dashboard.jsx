import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import CharacterGrid from '../components/Characters/CharacterGrid';
import { Aviso, Pagina, Seccion } from '../components/ui';
import { botonCls, cajaCls, enlacePrincipalCls, primerError } from '../utiles';

export default function Dashboard() {
    const { user } = useAuth();
    const [characters, setCharacters] = useState([]);
    const [loading, setLoading] = useState(true);

    const [error, setError] = useState('');

    const fetchCharacters = useCallback(async () => {
        try {
            const res = await api.get(`/users/characters/${user.id}`);
            setCharacters(res.data.characters);
            setError('');
        } catch (e) {
            setError(primerError(e));
        } finally {
            setLoading(false);
        }
    }, [user.id]);

    useEffect(() => {
        fetchCharacters();
    }, [fetchCharacters]);

    if (loading) return <Pagina ancho="max-w-5xl"><p className="text-stone-500 text-sm text-center py-24">Cargando tus aventureros…</p></Pagina>;

    return (
        <Pagina ancho="max-w-5xl">
            <header className="flex flex-wrap items-end justify-between gap-3 border-b border-stone-800 pb-4">
                <div className="min-w-0">
                    <p className="text-xs text-stone-500">Bienvenido de vuelta</p>
                    <h1 className="text-2xl font-bold text-stone-100 break-words">{user?.username}</h1>
                </div>
                {characters.length > 0 && <Link to="/nuevoPersonaje" className={enlacePrincipalCls}>Crear personaje</Link>}
            </header>

            {error ? (
                <div className="space-y-3">
                    <Aviso tono="error">No se han podido cargar tus personajes. {error}</Aviso>
                    <button type="button" onClick={() => { setLoading(true); fetchCharacters(); }} className={botonCls}>Reintentar</button>
                </div>
            ) : characters.length === 0 ? (
                <div className={`${cajaCls} px-4 py-12 text-center space-y-5`}>
                    <p className="text-stone-400 text-sm">Aún no tienes personajes.</p>
                    <Link to="/nuevoPersonaje" className={`${enlacePrincipalCls} inline-block`}>Crear personaje</Link>
                </div>
            ) : (
                <Seccion titulo="Tus aventureros" extra={<span className="text-xs text-stone-500">{characters.length}</span>}>
                    <CharacterGrid characters={characters} />
                </Seccion>
            )}
        </Pagina>
    );
}
