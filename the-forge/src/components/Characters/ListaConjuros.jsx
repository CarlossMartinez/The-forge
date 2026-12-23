import { useState } from 'react';
import { inputCls, nivelDeConjuro, normaliza, resumenDeConjuro } from '../../utiles';
import { Cupo, Opcion } from '../ui';

/**
 * Lista para elegir conjuros, por niveles y con buscador. La usan el creador y la subida de nivel.
 * limites: { trucos, conjuros }; null es sin límite y 0 esconde esa parte. nombre es cómo se cuentan los de nivel 1 o más.
 */
export default function ListaConjuros({ opciones, elegidos, limites, nombre = 'Conjuros', onAlterna }) {
    const [texto, setTexto] = useState('');
    const marcados = opciones.filter((h) => elegidos.includes(h.id));
    const trucos = marcados.filter((h) => h.level === 0).length;
    const cuenta = { trucos, conjuros: marcados.length - trucos };
    const parte = (h) => (h.level === 0 ? 'trucos' : 'conjuros');
    const mostrables = opciones.filter((h) => limites[parte(h)] !== 0 || elegidos.includes(h.id));
    const visibles = mostrables.filter((h) => normaliza(`${h.name} ${h.school}`).includes(normaliza(texto)));
    const niveles = [...new Set(visibles.map((h) => h.level))].sort((a, b) => a - b);
    const hay = (cual) => mostrables.some((h) => parte(h) === cual);

    return (
        <div className="space-y-2">
            {/* A la vista mientras se baja por la lista */}
            <div className="sticky top-14 z-[5] bg-stone-950 py-2 space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                    {hay('trucos') && <Cupo nombre="Trucos" lleva={cuenta.trucos} maximo={limites.trucos} />}
                    {hay('conjuros') && <Cupo nombre={nombre} lleva={cuenta.conjuros} maximo={limites.conjuros} />}
                </div>
                <input type="search" aria-label="Buscar un conjuro" placeholder="Buscar por nombre o escuela" value={texto} onChange={(e) => setTexto(e.target.value)} className={inputCls} />
            </div>
            {visibles.length === 0 && <p className="text-sm text-stone-400">{texto ? 'Ningún conjuro coincide.' : 'No hay conjuros que elegir.'}</p>}
            {niveles.map((nivel) => (
                <div key={nivel} className="space-y-1.5">
                    <h3 className="text-sm text-stone-300 pt-2">{nivel === 0 ? 'Trucos' : nivelDeConjuro(nivel)}</h3>
                    {visibles.filter((h) => h.level === nivel).map((h) => {
                        const marcada = elegidos.includes(h.id);
                        const maximo = limites[parte(h)];
                        return (
                            <Opcion key={h.id} tipo="checkbox" marcada={marcada} disabled={!marcada && maximo !== null && cuenta[parte(h)] >= maximo}
                                onChange={() => onAlterna(h.id)} titulo={h.name} detalle={[h.school, resumenDeConjuro(h.datos)].filter(Boolean).join(' · ')}>
                                <details className="px-3 pb-2 text-xs max-md:text-sm text-stone-400">
                                    <summary className="cursor-pointer w-fit py-1 max-md:py-3 max-md:-my-1 text-stone-500 hover:text-stone-300">Qué hace<span className="sr-only"> {h.name}</span></summary>
                                    <p className="leading-relaxed whitespace-pre-line">{h.description}</p>
                                </details>
                            </Opcion>
                        );
                    })}
                </div>
            ))}
        </div>
    );
}
