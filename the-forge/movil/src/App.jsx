import { Fragment } from 'react';
import { HashRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import CreateCharacter from '../../src/components/Characters/CreateCharacter';
import CharacterSheet from '../../src/pages/CharacterSheet';
import Apartado from '../../src/dragonball/Apartado';
import EditCharacter from '../../src/pages/EditCharacter';
import ImprimirFicha from '../../src/pages/ImprimirFicha';
import LevelUp from '../../src/pages/LevelUp';
import { botonPrincipalCls } from '../../src/utiles';
import Cuenta from './Cuenta';
import Importar from './Importar';
import Inicio from './Inicio';
import { ponVersionNueva, useInstalacion } from './instalacion';
import { MUNDO } from './mundo';
import { useNube } from './nube';

// Al pasar de un personaje a otro (p. ej. al duplicarlo) la pantalla empieza de cero
function ConClave({ children }) {
    const { id, codigo, clave } = useParams();
    return <Fragment key={id ?? codigo ?? clave}>{children}</Fragment>;
}

// La ficha se vuelve a leer cuando llegan cambios de otro dispositivo
function Ficha() {
    const { cambios } = useNube();
    return <CharacterSheet key={cambios} />;
}

// Con «#» en la dirección basta un alojamiento de archivos, y lo que va detrás no se envía a nadie
export default function App() {
    return (
        <HashRouter>
            <VersionNueva />
            <Routes>
                <Route path="/" element={<Inicio />} />
                {MUNDO === 'dragonball' && <Route path="/dragon-ball/manual/:clave" element={<ConClave><Apartado /></ConClave>} />}
                <Route path="/importar/:codigo?" element={<ConClave><Importar /></ConClave>} />
                <Route path="/cuenta" element={<Cuenta />} />
                <Route path="/nuevoPersonaje" element={<CreateCharacter apartado={MUNDO} />} />
                <Route path="/Personaje/:id" element={<ConClave><Ficha /></ConClave>} />
                <Route path="/Personaje/:id/subir-nivel" element={<LevelUp />} />
                <Route path="/Personaje/:id/editar" element={<EditCharacter />} />
                <Route path="/Personaje/:id/imprimir" element={<ImprimirFicha />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </HashRouter>
    );
}

function VersionNueva() {
    const { hayVersion } = useInstalacion();
    return hayVersion && (
        <div role="status" className="bg-acento-fondo border-b border-acento-borde px-4 py-2 flex items-center justify-between gap-3 text-sm text-texto print:hidden">
            Hay una versión nueva de la aplicación.
            <button type="button" onClick={ponVersionNueva} className={`${botonPrincipalCls} shrink-0`}>Actualizar</button>
        </div>
    );
}
