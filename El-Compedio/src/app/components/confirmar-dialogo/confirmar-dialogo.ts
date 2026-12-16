import { Component, input, output } from '@angular/core';

/**
 * ? Modal de confirmación reutilizable para los borrados.
 * ? Uso: <app-confirmar-dialogo [abierto]="x" titulo="..." (confirmar)="..." (cancelar)="..." />
 */
@Component({
  selector: 'app-confirmar-dialogo',
  template: `
    @if (abierto()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" (click)="cancelar.emit()">
        <div class="card w-full max-w-md shadow-2xl" (click)="$event.stopPropagation()" role="alertdialog" aria-modal="true">
          <h2 class="font-serif text-lg font-bold text-stone-100">{{ titulo() }}</h2>
          <p class="mt-2 text-sm text-stone-400">{{ mensaje() }}</p>
          <div class="mt-6 flex justify-end gap-3">
            <button class="btn-secundario" (click)="cancelar.emit()" [disabled]="cargando()">Cancelar</button>
            <button class="btn-peligro" (click)="confirmar.emit()" [disabled]="cargando()">
              {{ cargando() ? 'Eliminando…' : textoConfirmar() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmarDialogo {
  abierto = input<boolean>(false);
  titulo = input<string>('¿Seguro?');
  mensaje = input<string>('Esta acción no se puede deshacer.');
  textoConfirmar = input<string>('Eliminar');
  cargando = input<boolean>(false);

  confirmar = output<void>();
  cancelar = output<void>();
}
