import 'fake-indexeddb/auto';
import { compara } from './comparacion.js';

// Como si se hubiera pasado al apartado de Dragon Ball
globalThis.localStorage = { getItem: () => 'dragonball' };
const { default: api } = await import('../src/api.js');

compara(api, './servidor-dbdd.json');
