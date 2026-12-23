import { useState } from 'react';
import { conSigno, selectCls } from '../../utiles';
import { BotonTirada } from '../ui';

/**
 * Lo que se tira con un conjuro: el ataque con el bono del personaje, el daño y la curación.
 * tirada viene de ficha.hechizos. Con un espacio mayor cambian los dados, así que deja elegir el nivel.
 */
export default function TiradaConjuro({ nombre, tirada, tira, tiraDados }) {
    const [nivel, setNivel] = useState(null);
    const { ataque, bono, salvacion, cd, mitad, opciones } = tirada;
    // Al gastar otro nivel de personaje las opciones cambian: si el elegido ya no está, el más bajo
    const opcion = opciones.find((o) => o.nivel === nivel) ?? opciones[0];
    const partes = [[opcion.dano, tirada.tipo_dano], [opcion.dano2, tirada.tipo_dano2]].filter(([dados]) => dados);
    const texto = partes.map(([dados]) => dados).join(' + ');
    // Sin tirada de ataque los proyectiles impactan todos: se tiran juntos
    const juntos = ataque ? 1 : opcion.rayos;

    const info = [
        ataque && (ataque === 'cuerpo' ? 'Cuerpo a cuerpo' : 'A distancia'),
        salvacion && `Salvación de ${salvacion} CD ${cd}${mitad ? ', mitad si la supera' : ''}`,
        opcion.rayos > 1 && (ataque ? `${opcion.rayos} rayos, una tirada por rayo` : `${opcion.rayos} proyectiles`),
        partes.length > 0 && partes.map(([, tipo]) => tipo).filter(Boolean).join(' y '),
    ].filter(Boolean).join(' · ');

    return (
        <div className="space-y-2">
            {info && <p className="text-xs text-stone-500">{info}</p>}
            <div className="flex flex-wrap items-stretch gap-1.5">
                {ataque && <BotonTirada nombre="Atacar" valor={conSigno(bono)} etiqueta={`Atacar con ${nombre}, ${conSigno(bono)}`} onClick={() => tira(nombre, bono)} />}
                {partes.length > 0 && (
                    <BotonTirada nombre="Daño" valor={juntos > 1 ? `${juntos} × (${texto})` : texto} etiqueta={`Daño de ${nombre}, ${texto}`}
                        onClick={() => tiraDados({ nombre: `Daño de ${nombre}`, origen: ataque ? nombre : null, partes, veces: juntos, mitad })} />
                )}
                {opcion.cura && (
                    <BotonTirada nombre="Curar" valor={opcion.cura} etiqueta={`Curación de ${nombre}, ${opcion.cura}`}
                        onClick={() => tiraDados({ nombre: `Curación de ${nombre}`, partes: [[opcion.cura]] })} />
                )}
                {opciones.length > 1 && (
                    <select aria-label={`Espacio para ${nombre}`} value={opcion.nivel} onChange={(e) => setNivel(Number(e.target.value))} className={`${selectCls} !w-auto max-md:flex-1`}>
                        {opciones.map((o) => <option key={o.nivel} value={o.nivel}>Espacio de nivel {o.nivel}</option>)}
                    </select>
                )}
            </div>
        </div>
    );
}
