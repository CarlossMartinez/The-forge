import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompedioService } from '../../services/compedio-service';
import { AuthService } from '../../services/auth-service';
import { Manual } from '../../models/manual-interface';
import { ManualType } from '../../shared/enums/manual-type.enum';

// Orden en el que salen los tipos, tanto en los filtros como en la lista
const TIPOS = [ManualType.Oficial, ManualType.Premium, ManualType.Homebrew];

/**
 * ? Portada de El Compendio: presenta la app y deja buscar entre los manuales publicados.
 */
@Component({
  imports: [RouterLink],
  selector: 'app-manuales-component',
  standalone: true,
  templateUrl: './manuales-component.html',
})
export class ManualesComponent {
  private compedioService = inject(CompedioService);
  auth = inject(AuthService);

  manuales = signal<Manual[]>([]);
  cargando = signal<boolean>(true);
  error = signal<string | null>(null);

  busqueda = signal<string>('');
  tipo = signal<ManualType | null>(null);

  // * Solo los tipos que tienen algún manual, para no enseñar filtros vacíos
  tipos = computed(() =>
    TIPOS.map((tipo) => ({
      tipo,
      total: this.manuales().filter((m) => m.manual_type === tipo).length,
    })).filter(({ total }) => total > 0),
  );

  filtrados = computed(() => {
    const texto = this.normalizar(this.busqueda());
    const tipo = this.tipo();
    return this.manuales().filter(
      (m) =>
        (!tipo || m.manual_type === tipo) &&
        this.normalizar(`${m.name} ${m.manual_code} ${m.system} ${m.description}`).includes(texto),
    );
  });

  constructor() {
    this.cargarManuales();
  }

  cargarManuales(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.compedioService.obtenerManuales().subscribe({
      next: (data) => {
        // ! El back devuelve también los desactivados: esos solo los ve su dueño en "Mis manuales"
        this.manuales.set(
          data
            .filter((m) => m.is_active)
            .sort(
              (a, b) =>
                TIPOS.indexOf(a.manual_type) - TIPOS.indexOf(b.manual_type) ||
                a.name.localeCompare(b.name, 'es'),
            ),
        );
        this.cargando.set(false);
      },
      error: (err) => {
        console.error('Error al obtener los manuales:', err);
        this.error.set('No se han podido cargar los manuales.');
        this.cargando.set(false);
      },
    });
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.tipo.set(null);
  }

  esMio(manual: Manual): boolean {
    const user = this.auth.usuario();
    return user !== null && Number(manual.user_id) === user.id;
  }

  etiquetaTipo(tipo: ManualType): string {
    // El valor en BD es "Hombrew", pero al usuario le enseño "Homebrew"
    return tipo === ManualType.Homebrew ? 'Homebrew' : tipo;
  }

  // Sin mayúsculas ni tildes, para que "dragon" encuentre "Dragón"
  private normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }
}
