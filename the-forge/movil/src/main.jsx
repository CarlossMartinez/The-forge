import { createRoot } from 'react-dom/client';
import './estilos.css';
import App from './App.jsx';
import { arranca } from './instalacion.js';

arranca();
createRoot(document.getElementById('root')).render(<App />);
