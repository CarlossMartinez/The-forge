import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import CharacterGrid from '../components/Characters/CharacterGrid';
import SeccionesDelManual from '../dragonball/SeccionesDelManual';
import { Aviso, Pagina, Seccion } from '../components/ui';
import { APARTADOS, terminosDe } from '../terminos';
import { botonCls, cajaCls, enlacePrincipalCls, primerError } from '../utiles';

// El inicio de cada apartado, con sus personajes. El de Dragon Ball tiene además su manual para consultarlo
export default function Dashboard({ apartado = 'dnd' }) {
    const { user } = useAuth();
    const T = terminosDe(apartado);
    const [todos, setTodos] = useState([]);
    const [loading, setLoading] = useState(true);

    const [error, setError] = useState('');

    const fetchCharacters = useCallback(async () => {
        try {
            const res = await api.get(`/users/characters/${user.id}`);
            setTodos(res.data.characters);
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

    if (loading) return <Pagina ancho="max-w-5xl"><p className="text-tenue text-sm text-center py-24">Cargando tus aventureros…</p></Pagina>;

    const characters = todos.filter((c) => c.apartado === apartado);

    return (
        <Pagina ancho="max-w-5xl">
            <nav aria-label="Apartados de The Forge" className="grid grid-cols-2 gap-1.5 md:max-w-md">
                {Object.entries(APARTADOS).map(([clave, { nombre, inicio }]) => {
                    const cuantos = todos.filter((c) => c.apartado === clave).length;
                    return (
                        <Link key={clave} to={inicio} aria-current={clave === apartado ? 'page' : undefined}
                            className={`min-h-12 px-3 flex items-center justify-center rounded-lg border text-sm font-semibold transition-colors ${clave === apartado ? 'border-acento-borde bg-acento-fondo text-acento' : 'border-borde bg-panel text-suave hover:border-acento-borde'}`}>
                            {nombre}{cuantos > 0 && <span className="ml-1.5 text-xs font-normal">{cuantos}</span>}
                        </Link>
                    );
                })}
            </nav>
            <header className="flex flex-wrap items-end justify-between gap-3 border-b border-borde pb-4">
                <div className="min-w-0">
                    <p className="text-xs text-tenue">Bienvenido de vuelta</p>
                    <h1 className="text-2xl font-bold text-titulo break-words">{user?.username}</h1>
                </div>
                {characters.length > 0 && <Link to={T.crear} className={enlacePrincipalCls}>Crear personaje</Link>}
            </header>

            {error ? (
                <div className="space-y-3">
                    <Aviso tono="error">No se han podido cargar tus personajes. {error}</Aviso>
                    <button type="button" onClick={() => { setLoading(true); fetchCharacters(); }} className={botonCls}>Reintentar</button>
                </div>
            ) : characters.length === 0 ? (
                <div className={`${cajaCls} px-4 py-12 text-center space-y-5`}>
                    <p className="text-suave text-sm">Aún no tienes personajes de {T.nombre}.</p>
                    <Link to={T.crear} className={`${enlacePrincipalCls} inline-block`}>Crear personaje</Link>
                </div>
            ) : (
                <Seccion titulo={T.tuyos} extra={<span className="text-xs text-tenue">{characters.length}</span>}>
                    <CharacterGrid characters={characters} />
                </Seccion>
            )}
            {apartado === 'dragonball' && <SeccionesDelManual />}
        </Pagina>
    );
}
