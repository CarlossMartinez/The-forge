import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

/**
 * Las reglas de D&D son las mismas que las del servidor aunque el manual sea otro. Para compararlas, el manual de la
 * aplicación se cambia por el del servidor. Hay que importarlo antes que api.js.
 */
registerHooks({
    load(url, contexto, sigue) {
        if (!url.endsWith('/movil/manual/manual.json')) return sigue(url, contexto);
        const datos = JSON.parse(readFileSync(new URL('../../../back-forge/public/Data/srd/srd_5e.json', import.meta.url), 'utf8'));
        return { format: 'json', shortCircuit: true, source: JSON.stringify({ version: '1.0.0', ...datos }) };
    },
});
