import CharacterCard from "./CharacterCard";

export default function CharacterGrid({ characters }) {
    return (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {characters.map(c => <li key={c.id}><CharacterCard character={c} /></li>)}
        </ul>
    );
}
