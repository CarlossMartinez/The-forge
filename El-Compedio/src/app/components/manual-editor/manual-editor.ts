import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CompedioService, ElementoSeccion } from '../../services/compedio-service';
import { AuthService } from '../../services/auth-service';
import { ManualFull } from '../../models/manualFull-interface';
import { ManualSection } from '../../shared/constantes/manualSection';
import { CampoSeccion, ordenSecciones, seccionesConfig } from '../../shared/constantes/seccionesConfig';
import { ManualType } from '../../shared/enums/manual-type.enum';
import { mensajeDeError } from '../../shared/utils/errores';
import { ConfirmarDialogo } from '../confirmar-dialogo/confirmar-dialogo';
import { OpcionRelacion, SeccionForm } from '../seccion-form/seccion-form';

/**
 * ? El corazón del editor. Carga el manual entero (/manuals/full/{code}) y deja
 * ? añadir, editar y borrar cada relación: clases, subclases, razas, subrazas, conjuros...
 * ? A la izquierda las secciones (sidebar), a la derecha la lista de la sección elegida.
 */
@Component({
  selector: 'app-manual-editor',
  imports: [RouterLink, SeccionForm, ConfirmarDialogo],
  templateUrl: './manual-editor.html',
})
export class ManualEditor {
  private compedioService = inject(CompedioService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  manual_code: string = this.route.snapshot.paramMap.get('manual_code') ?? '';

  manualFull = signal<ManualFull | null>(null);
  cargando = signal<boolean>(true);
  error = signal<string | null>(null);

  readonly secciones = ordenSecciones;
  readonly config = seccionesConfig;
  seccionActiva = signal<ManualSection>('classes');

  // Formulario abierto: undefined = cerrado, null = creando, elemento = editando
  enEdicion = signal<ElementoSeccion | null | undefined>(undefined);

  // Borrados
  elementoAEliminar = signal<ElementoSeccion | null>(null);
  manualAEliminar = signal<boolean>(false);
  eliminando = signal<boolean>(false);

  // Elementos de la sección elegida
  elementos = computed<ElementoSeccion[]>(() => {
    const manual = this.manualFull();
    return (manual?.[this.seccionActiva()] as unknown as ElementoSeccion[] | undefined) ?? [];
  });

  // ? Opciones para los selects de relación (subclase -> clase, subraza -> raza)
  opcionesRelacion = computed<Partial<Record<ManualSection, OpcionRelacion[]>>>(() => {
    const manual = this.manualFull();
    return {
      classes: manual?.classes.map(({ id, name }) => ({ id, name })) ?? [],
      races: manual?.races.map(({ id, name }) => ({ id, name })) ?? [],
    };
  });

  // Campos que enseño como "chips" en cada tarjeta (todo menos nombre y descripción)
  camposExtra = computed<CampoSeccion[]>(() =>
    this.config[this.seccionActiva()].campos.filter((c) => c.key !== 'name' && c.key !== 'description')
  );

  constructor() {
    this.cargarManual();
  }

  cargarManual(): void {
    this.compedioService.obtenerManualFull(this.manual_code).subscribe({
      next: (data) => {
        if (!data) {
          this.error.set('Manual no encontrado');
        } else if (Number(data.user_id) !== this.auth.usuario()?.id) {
          // ? Si no es tuyo, lo ves en modo lectura desde El Compendio
          this.router.navigate(['/manual', this.manual_code]);
          return;
        }
        this.manualFull.set(data);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(mensajeDeError(err, 'Error al obtener el manual'));
      },
    });
  }

  contar(seccion: ManualSection): number {
    return (this.manualFull()?.[seccion] as unknown[] | undefined)?.length ?? 0;
  }

  /**
   * Texto que enseño para un campo extra. Las relaciones las traduzco de id a nombre.
   */
  valorCampo(elemento: ElementoSeccion, campo: CampoSeccion): string | null {
    const valor = elemento[campo.key];
    if (valor === null || valor === undefined || valor === '') return null;
    if (campo.tipo === 'relacion' && campo.relacion) {
      const opcion = this.opcionesRelacion()[campo.relacion]?.find((o) => o.id === valor);
      return opcion?.name ?? `#${valor}`;
    }
    if (campo.tipo === 'boolean') return valor ? campo.label : null;
    if (campo.key === 'hit_die') return `d${valor}`;
    return `${campo.label}: ${valor}`;
  }

  // Tras guardar un elemento recargo el manual entero, así subrazas/subclases ven los cambios
  alGuardar(): void {
    this.enEdicion.set(undefined);
    this.cargarManual();
  }

  confirmarEliminarElemento(): void {
    const elemento = this.elementoAEliminar();
    if (!elemento) return;
    this.eliminando.set(true);
    this.compedioService.eliminarElemento(this.seccionActiva(), elemento.id).subscribe({
      next: () => {
        this.eliminando.set(false);
        this.elementoAEliminar.set(null);
        this.cargarManual();
      },
      error: (err) => {
        this.eliminando.set(false);
        this.elementoAEliminar.set(null);
        this.error.set(mensajeDeError(err, 'No se ha podido eliminar'));
      },
    });
  }

  confirmarEliminarManual(): void {
    this.eliminando.set(true);
    this.compedioService.eliminarManual(this.manual_code).subscribe({
      next: () => this.router.navigate(['/editor']),
      error: (err) => {
        this.eliminando.set(false);
        this.manualAEliminar.set(false);
        this.error.set(mensajeDeError(err, 'No se ha podido eliminar el manual'));
      },
    });
  }

  etiquetaTipo(tipo: ManualType): string {
    return tipo === ManualType.Homebrew ? 'Homebrew' : tipo;
  }
}
