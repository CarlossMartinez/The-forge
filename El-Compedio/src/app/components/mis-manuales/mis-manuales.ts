import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompedioService } from '../../services/compedio-service';
import { AuthService } from '../../services/auth-service';
import { Manual } from '../../models/manual-interface';
import { ConfirmarDialogo } from '../confirmar-dialogo/confirmar-dialogo';
import { mensajeDeError } from '../../shared/utils/errores';
import { ManualType } from '../../shared/enums/manual-type.enum';

/**
 * ? Panel principal del editor: lista los manuales del usuario logueado
 * ? y desde aquí se crean, se abren para editar, se activan/desactivan y se eliminan.
 */
@Component({
  selector: 'app-mis-manuales',
  imports: [RouterLink, ConfirmarDialogo],
  templateUrl: './mis-manuales.html',
})
export class MisManuales {
  private compedioService = inject(CompedioService);
  private auth = inject(AuthService);

  manuales = signal<Manual[]>([]);
  cargando = signal<boolean>(true);
  error = signal<string | null>(null);

  // Manual pendiente de confirmar borrado
  aEliminar = signal<Manual | null>(null);
  eliminando = signal<boolean>(false);

  readonly ManualType = ManualType;

  constructor() {
    this.cargarManuales();
  }

  cargarManuales(): void {
    const user = this.auth.usuario();
    if (!user) return;
    this.cargando.set(true);
    this.compedioService.obtenerManualesDeUsuario(user.id).subscribe({
      next: (data) => {
        this.manuales.set(data);
        this.cargando.set(false);
      },
      error: (err) => {
        console.error('Error al obtener mis manuales', err);
        this.error.set(mensajeDeError(err, 'Error al obtener tus manuales'));
        this.cargando.set(false);
      },
    });
  }

  cambiarEstado(manual: Manual): void {
    const nuevoEstado = !manual.is_active;
    this.compedioService.cambiarEstadoManual(manual.manual_code, nuevoEstado).subscribe({
      next: () => {
        // Actualizo solo ese manual en la lista, sin recargar todo
        this.manuales.update((lista) =>
          lista.map((m) => (m.manual_code === manual.manual_code ? { ...m, is_active: nuevoEstado } : m))
        );
      },
      error: (err) => this.error.set(mensajeDeError(err, 'No se ha podido cambiar el estado')),
    });
  }

  confirmarEliminar(): void {
    const manual = this.aEliminar();
    if (!manual) return;
    this.eliminando.set(true);
    this.compedioService.eliminarManual(manual.manual_code).subscribe({
      next: () => {
        this.manuales.update((lista) => lista.filter((m) => m.manual_code !== manual.manual_code));
        this.eliminando.set(false);
        this.aEliminar.set(null);
      },
      error: (err) => {
        this.eliminando.set(false);
        this.aEliminar.set(null);
        this.error.set(mensajeDeError(err, 'No se ha podido eliminar el manual'));
      },
    });
  }

  etiquetaTipo(tipo: ManualType): string {
    // El valor en BD es "Hombrew", pero al usuario le enseño "Homebrew"
    return tipo === ManualType.Homebrew ? 'Homebrew' : tipo;
  }
}
