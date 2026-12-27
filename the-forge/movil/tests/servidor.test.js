import 'fake-indexeddb/auto';
import api from '../src/api.js';
import { compara } from './comparacion.js';

compara(api, './servidor.json');
