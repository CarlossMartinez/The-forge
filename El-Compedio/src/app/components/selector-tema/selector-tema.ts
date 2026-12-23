import { Component, signal } from '@angular/core';

declare global {
  interface Window {
    // La define public/tema.js
    aplicaTema?: () => void;
  }
}

/**
 * ? Elige entre claro, oscuro o como el sistema (vacío). El tema lo aplica public/tema.js.
 * ? El desplegable va encima del icono, transparente: así se abre el del propio móvil.
 */
@Component({
  selector: 'app-selector-tema',
  template: `
    <span class="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-suave transition-colors hover:bg-realce hover:text-titulo has-focus-visible:outline-2 has-focus-visible:outline-acento max-md:h-11 max-md:w-11">
      <svg aria-hidden="true" viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-2" stroke-linecap="round" stroke-linejoin="round">
        <path class="tema-oscuro:hidden" d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        <path class="tema-claro:hidden" d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
      </svg>
      <select #selector aria-label="Modo de color" title="Modo de color" (change)="cambia(selector.value)" class="absolute inset-0 h-full w-full cursor-pointer bg-panel text-base text-texto opacity-0">
        <option value="" [selected]="tema() === ''">Como el sistema</option>
        <option value="claro" [selected]="tema() === 'claro'">Claro</option>
        <option value="oscuro" [selected]="tema() === 'oscuro'">Oscuro</option>
      </select>
    </span>
  `,
})
export class SelectorTema {
  tema = signal(localStorage.getItem('tema') ?? '');

  cambia(elegido: string): void {
    if (elegido) localStorage.setItem('tema', elegido);
    else localStorage.removeItem('tema');
    window.aplicaTema?.();
    this.tema.set(elegido);
  }
}
