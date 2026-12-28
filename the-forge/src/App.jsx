import { Fragment } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import AuthCallback from './pages/AuthCallback';
import Dashboard from './pages/Dashboard';
import CreateCharacter from './components/Characters/CreateCharacter';
import CharacterSheet from './pages/CharacterSheet'
import LevelUp from './pages/LevelUp';
import EditCharacter from './pages/EditCharacter';
import ImprimirFicha from './pages/ImprimirFicha';
import Apartado from './dragonball/Apartado';

// Al pasar de un personaje a otro (p. ej. al duplicarlo) la pantalla empieza de cero
function ConClave({ children }) {
    const { id, clave } = useParams();
    return <Fragment key={id ?? clave}>{children}</Fragment>;
}

export default function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <Routes>
                    {/* Rutas públicas */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/auth/callback" element={<AuthCallback />} />
                    <Route path="/login-success" element={<AuthCallback />} />

                    {/* Ficha compartida por enlace: se ve sin cuenta */}
                    <Route path="/compartido/:token" element={<ImprimirFicha />} />

                    {/* Rutas protegidas */}
                    <Route element={<ProtectedRoute />}>
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/nuevoPersonaje" element={<CreateCharacter key="dnd" />}></Route>
                        <Route path="/dragon-ball" element={<Dashboard apartado="dragonball" />} />
                        <Route path="/dragon-ball/nuevo" element={<CreateCharacter key="dragonball" apartado="dragonball" />} />
                        <Route path="/dragon-ball/manual/:clave" element={<ConClave><Apartado /></ConClave>} />
                        <Route path="/Personaje/:id" element={<ConClave><CharacterSheet /></ConClave>}></Route>
                        <Route path="/Personaje/:id/subir-nivel" element={<LevelUp />} />
                        <Route path="/Personaje/:id/editar" element={<EditCharacter />} />
                        <Route path="/Personaje/:id/imprimir" element={<ImprimirFicha />} />
                    </Route>

                    {/* Una dirección que no existe no se queda en blanco */}
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                </Routes>
            </AuthProvider>
        </BrowserRouter>
    );
}