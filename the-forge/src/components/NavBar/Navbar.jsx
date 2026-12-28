import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import SelectorTema from "../SelectorTema";

const links = [
    { to: "/dashboard",       label: "D&D" },
    { to: "/dragon-ball",     label: "Dragon Ball" },
    { to: "/nuevoPersonaje",  label: "Nuevo aventurero" },
];

export default function Navbar() {
    const { user, logout } = useAuth();
    const [open, setOpen] = useState(false);

    const handleLogout = async () => {
        await logout();
        window.location.href = '/login';
    };

    const link = ({ isActive }) =>
        `text-sm transition-colors ${isActive ? "text-acento" : "text-suave hover:text-titulo"}`;

    return (
        <>
        <header className="sticky top-0 z-20 w-full bg-fondo/90 backdrop-blur border-b border-borde print:hidden">
            <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
                <Link to="/dashboard" className="font-serif text-lg font-bold uppercase tracking-wide text-acento">The Forge</Link>

                {/* En pc*/}
                <nav className="hidden md:flex gap-6">
                    {links.map(l => <NavLink key={l.to} to={l.to} className={link}>{l.label}</NavLink>)}
                </nav>

                <div className="flex items-center gap-3 max-md:gap-1">
                    {user.image && (
                        <img src={user.image} alt="Avatar" className="w-8 h-8 rounded-full object-cover border border-borde-fuerte" />
                    )}
                    <span className="hidden md:block text-sm text-texto">{user.username}</span>
                    <button onClick={handleLogout} className="hidden md:block text-xs text-tenue hover:text-peligro transition-colors">
                        Salir
                    </button>

                    <SelectorTema />

                    {/* Hamburger */}
                    <button onClick={() => setOpen(o => !o)} aria-label="Menú" aria-expanded={open}
                        className="md:hidden flex flex-col items-center justify-center gap-1.5 w-11 h-11 -mr-3">
                        <span className={`block w-5 h-0.5 bg-suave transition-transform ${open ? "rotate-45 translate-y-2" : ""}`} />
                        <span className={`block w-5 h-0.5 bg-suave transition-opacity ${open ? "opacity-0" : ""}`} />
                        <span className={`block w-5 h-0.5 bg-suave transition-transform ${open ? "-rotate-45 -translate-y-2" : ""}`} />
                    </button>
                </div>
            </div>
            {open && (
                <div className="md:hidden border-t border-borde px-4 py-2 flex flex-col">
                    {links.map(l => (
                        <NavLink key={l.to} to={l.to} className={(estado) => `${link(estado)} !text-base py-3`} onClick={() => setOpen(false)}>
                            {l.label}
                        </NavLink>
                    ))}
                    <div className="flex items-center justify-between pl-0 border-t border-borde">
                        <span className="text-sm text-texto">{user.username}</span>
                        <button onClick={handleLogout} className="min-h-11 px-3 -mr-3 text-sm text-suave hover:text-peligro transition-colors">
                            Salir
                        </button>
                    </div>
                </div>
            )}
        </header>
        </>
    );
}