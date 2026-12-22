import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { CompedioService, ElementoSeccion } from '../../services/compedio-service';
import { ManualSection } from '../../shared/constantes/manualSection';
import { CampoSeccion, seccionesConfig } from '../../shared/constantes/seccionesConfig';
import { mensajeDeError } from '../../shared/utils/errores';

export interface OpcionRelacion {
  id: number,
  name: string,
  // Nombre del manual, para agrupar cuando hay opciones de varios
  grupo?: string,
  // false = solo se enseña si el elemento ya la tenía elegida
  usable?: boolean,
}

/**
 * ? Formulario GENÉRICO para cualquier sección del manual (clase, subraza, conjuro...).
 * ? Lee los campos de seccionesConfig y monta el FormGroup solo.
 * ? Si recibe un elemento, lo edita (PUT); si no, crea uno nuevo (POST).
 */
@Component({
  selector: 'app-seccion-form',
  imports: [ReactiveFormsModule],
  templateUrl: './seccion-form.html',
})
export class SeccionForm implements OnInit {
  private fb = inject(FormBuilder);
  private compedioService = inject(CompedioService);

  seccion = input.required<ManualSection>();
  manualCode = input.required<string>();
  elemento = input<ElementoSeccion | null>(null);
  // Para los selects de relación: { races: [...], classes: [...] }
  opcionesRelacion = input<Partial<Record<ManualSection, OpcionRelacion[]>>>({});

  guardado = output<void>();
  cancelar = output<void>();

  config = computed(() => seccionesConfig[this.seccion()]);

  form!: FormGroup;
  guardando = signal<boolean>(false);
  error = signal<string | null>(null);

  ngOnInit(): void {
    const controles: Record<string, [unknown, ValidatorFn[]]> = {};
    const elemento = this.elemento();

    for (const campo of this.config().campos) {
      controles[campo.key] = [this.valorInicial(campo, elemento), this.validadores(campo)];
    }
    this.form = this.fb.group(controles);
  }

  private valorInicial(campo: CampoSeccion, elemento: ElementoSeccion | null): unknown {
    const valor = elemento?.[campo.key];
    if (valor !== undefined && valor !== null) return campo.tipo === 'boolean' ? Boolean(valor) : valor;
    if (campo.tipo === 'boolean') return false;
    if (campo.tipo === 'number') return campo.requerido ? (campo.min ?? 0) : null;
    return campo.tipo === 'select' || campo.tipo === 'relacion' ? null : '';
  }

  private validadores(campo: CampoSeccion): ValidatorFn[] {
    const lista: ValidatorFn[] = [];
    if (campo.requerido) lista.push(Validators.required);
    if (campo.maxLength) lista.push(Validators.maxLength(campo.maxLength));
    if (campo.min !== undefined) lista.push(Validators.min(campo.min));
    if (campo.max !== undefined) lista.push(Validators.max(campo.max));
    return lista;
  }

  opciones(campo: CampoSeccion): OpcionRelacion[] {
    const lista = campo.relacion ? this.opcionesRelacion()[campo.relacion] ?? [] : [];
    return lista.filter((o) => o.usable !== false || o.id === this.elemento()?.[campo.key]);
  }

  // Las mismas opciones agrupadas por manual, en el orden en el que llegan (primero el manual actual)
  grupos(campo: CampoSeccion): { nombre: string, opciones: OpcionRelacion[] }[] {
    const grupos = new Map<string, OpcionRelacion[]>();
    for (const opcion of this.opciones(campo)) {
      const nombre = opcion.grupo ?? '';
      grupos.set(nombre, [...(grupos.get(nombre) ?? []), opcion]);
    }
    return [...grupos].map(([nombre, opciones]) => ({ nombre, opciones }));
  }

  // Los campos select/relación solo se ven si tiene sentido (la característica de conjuros solo si lanza conjuros)
  visible(campo: CampoSeccion): boolean {
    if (campo.key === 'spellcasting_ability') return !!this.form.get('spellcaster')?.value;
    return true;
  }

  invalido(key: string): boolean {
    const c = this.form.get(key);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  /**
   * Convierte los valores del form a lo que espera Laravel (números como número, vacíos como null)
   */
  private construirPayload(): Record<string, unknown> {
    const payload: Record<string, unknown> = { manual_code: this.manualCode() };
    for (const campo of this.config().campos) {
      let valor = this.form.get(campo.key)?.value;
      if (campo.tipo === 'number' || campo.tipo === 'relacion' || (campo.tipo === 'select' && typeof campo.opciones?.[0] === 'number')) {
        valor = valor === '' || valor === null || valor === undefined ? null : Number(valor);
      }
      if (campo.tipo === 'select' && valor === '') valor = null;
      payload[campo.key] = valor;
    }
    // Si no lanza conjuros no tiene característica de conjuros
    if (payload['spellcaster'] === false) payload['spellcasting_ability'] = null;
    return payload;
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.error.set(null);

    const datos = this.construirPayload();
    const elemento = this.elemento();
    const peticion = elemento
      ? this.compedioService.editarElemento(this.seccion(), elemento.id, datos)
      : this.compedioService.crearElemento(this.seccion(), datos);

    peticion.subscribe({
      next: () => {
        this.guardando.set(false);
        this.guardado.emit();
      },
      error: (err) => {
        this.guardando.set(false);
        this.error.set(mensajeDeError(err, `No se ha podido guardar: ${this.config().singular}`));
      },
    });
  }
}
