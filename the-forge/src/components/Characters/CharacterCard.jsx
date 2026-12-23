import { Link } from 'react-router-dom';
import { nombreClases } from '../../utiles';

export default function CharacterCard({ character }) {
    const origen = [character.subrace_name ?? character.race?.name, character.background?.name].filter(Boolean).join(' · ');

    return (
        <Link to={`/Personaje/${character.id}`} className="h-full bg-panel border border-borde hover:border-acento rounded-lg shadow-sm p-4 transition-colors flex gap-3 items-start">
            {character.image
                ? <img src={character.image} alt="" className="w-12 h-12 rounded-full object-cover border border-borde-fuerte shrink-0" />
                : <div aria-hidden="true" className="w-12 h-12 rounded-full bg-acento-fondo border border-acento-borde flex items-center justify-center font-bold text-acento shrink-0">{(character.name || '?')[0]}</div>}
            <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-bold text-titulo truncate">{character.name}</h2>
                    <span className="shrink-0 text-xs text-acento">Nivel {character.level}</span>
                </div>
                <p className="text-xs text-suave mt-0.5">{nombreClases(character) || 'Sin clase'}</p>
                {origen && <p className="text-xs text-tenue">{origen}</p>}
                {character.description && <p className="text-xs text-suave mt-2 line-clamp-2 leading-relaxed">{character.description}</p>}
            </div>
        </Link>
    );
}
