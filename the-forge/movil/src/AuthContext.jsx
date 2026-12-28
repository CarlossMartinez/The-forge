import { MUNDO } from './mundo';

// Sustituye a src/context/AuthContext.jsx: aquí no hay cuentas, solo quien usa el dispositivo.
// El número sirve para guardar el personaje a medio crear, y cada apartado tiene el suyo
const YO = { user: { id: MUNDO === 'dnd' ? 'local' : `local-${MUNDO}` } };

export const useAuth = () => YO;
