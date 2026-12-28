import { createRoot } from 'react-dom/client';
import './estilos.css';
import App from './App.jsx';
import { arranca } from './instalacion.js';
import { arrancaNube } from './nube.js';

arranca();
arrancaNube();
createRoot(document.getElementById('root')).render(<App />);
