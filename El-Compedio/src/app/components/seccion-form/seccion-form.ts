import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { CompedioService, ElementoSeccion } from '../../services/compedio-service';
import { ManualSection } from '../../shared/constantes/manualSection';
import { Modificador, escribeEscala, leeEscala } from '../../shared/constantes/modificadores';
import { CampoAvanzado, CampoSeccion, seccionesConfig } from '../../shared/constantes/seccionesConfig';
import { mensajeDeError } from '../../shared/utils/errores';
import { EditorModificadores } from '../editor-modificadores/editor-modificadores';

export interface RasgoDado {
  id: number,
  nivel: number,
}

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
  imports: [ReactiveFormsModule, EditorModificadores],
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
  // Lo que cambia la ficha, por key. Se compara con lo inicial para enviar solo lo que se toque
  avanzados = signal<Record<string, unknown>>({});
  private inicial: Record<string, unknown> = {};
  guardando = signal<boolean>(false);
  error = signal<string | null>(null);

  ngOnInit(): void {
    const controles: Record<string, [unknown, ValidatorFn[]]> = {};
    const elemento = this.elemento();

    for (const campo of this.config().campos) {
      controles[campo.key] = [this.valorInicial(campo, elemento), this.validadores(campo)];
    }
    this.form = this.fb.group(controles);

    for (const campo of this.config().avanzados ?? []) {
      this.inicial[campo.key] = this.valorAvanzado(campo, elemento);
    }
    this.avanzados.set({ ...this.inicial });
  }

  private valorInicial(campo: CampoSeccion, elemento: ElementoSeccion | null): unknown {
    const valor = elemento?.[campo.key];
    if (valor !== undefined && valor !== null) return campo.tipo === 'boolean' ? Boolean(valor) : valor;
    if (campo.tipo === 'boolean') return false;
    if (campo.tipo === 'number') return campo.requerido ? (campo.min ?? 0) : null;
    return campo.tipo === 'select' || campo.tipo === 'relacion' ? null : '';
  }

  // "datos.ca" está en elemento.datos.ca
  private valorAvanzado(campo: CampoAvanzado, elemento: ElementoSeccion | null): unknown {
    const valor = campo.key.split('.').reduce<any>((o, parte) => o?.[parte], elemento);
    switch (campo.tipo) {
      case 'modificadores': case 'rasgos': case 'clases': return valor ?? [];
      case 'escala': return escribeEscala(valor);
      case 'lista': return (valor ?? []).join(', ');
      case 'boolean': return !!valor;
      default: return valor ?? '';
    }
  }

  ponAvanzado(key: string, valor: unknown): void {
    this.avanzados.update((actual) => ({ ...actual, [key]: valor }));
  }

  modificadores(key: string): Modificador[] {
    return this.avanzados()[key] as Modificador[];
  }

  // La progresión de conjuros solo tiene sentido si lanza conjuros
  visibleAvanzado(campo: CampoAvanzado): boolean {
    const deConjuros = ['progression.caster', 'progression.spell_mode', 'progression.cantrips', 'progression.spells'].includes(campo.key);
    return !deConjuros || !!this.form.get('spellcaster')?.value;
  }

  rasgo(key: string, id: number): RasgoDado | undefined {
    return (this.avanzados()[key] as RasgoDado[]).find((r) => r.id === id);
  }

  ponRasgo(key: string, id: number, nivel: number | null): void {
    const otros = (this.avanzados()[key] as RasgoDado[]).filter((r) => r.id !== id);
    this.ponAvanzado(key, nivel === null ? otros : [...otros, { id, nivel }]);
  }

  tieneClase(key: string, id: number): boolean {
    return (this.avanzados()[key] as number[]).includes(id);
  }

  alternaClase(key: string, id: number): void {
    const actuales = this.avanzados()[key] as number[];
    this.ponAvanzado(key, actuales.includes(id) ? actuales.filter((c) => c !== id) : [...actuales, id]);
  }

  /**
   * Añade al payload lo que haya cambiado. Lanza un Error si una tabla por niveles no se entiende.
   */
  private anadeAvanzados(payload: Record<string, unknown>): void {
    const valores = this.avanzados();
    const cambia = (key: string) => JSON.stringify(valores[key]) !== JSON.stringify(this.inicial[key]);

    for (const campo of this.config().avanzados ?? []) {
      const [grupo, hijo] = campo.key.split('.');
      if (!hijo) {
        if (cambia(campo.key)) {
          payload[grupo] = campo.tipo === 'rasgos' ? (valores[grupo] as RasgoDado[]).map(({ id, nivel }) => ({ id, nivel })) : valores[grupo];
        }
        continue;
      }
      // El back mezcla la progresión con la que hubiera, pero los datos de un objeto los guarda enteros
      if (grupo === 'progression' ? !cambia(campo.key) : !this.config().avanzados!.some((c) => c.key.startsWith(`${grupo}.`) && cambia(c.key))) continue;
      const nombre = grupo === 'progression' ? 'progresion' : grupo;
      const destino = (payload[nombre] ??= grupo === 'progression' ? {} : { ...(this.elemento()?.[grupo] as object | null) }) as Record<string, unknown>;
      const valor = this.aValor(campo, valores[campo.key]);
      if (valor === null && grupo !== 'progression') delete destino[hijo];
      else if (!(valor === null && ['subclass_level', 'spell_mode'].includes(hijo))) destino[hijo] = valor;
    }
    if (payload['spellcaster'] === false && this.elemento()?.['spellcaster']) {
      payload['progresion'] = { ...(payload['progresion'] as object | undefined), caster: null };
    }
  }

  private aValor(campo: CampoAvanzado, valor: unknown): unknown {
    if (campo.tipo === 'boolean') return valor ? true : null;
    const texto = String(valor ?? '').trim();
    if (texto === '') return null;
    if (campo.tipo === 'number') return Math.trunc(Number(texto));
    if (campo.tipo === 'lista') return texto.split(',').map((t) => t.trim()).filter(Boolean);
    if (campo.tipo === 'escala') {
      const escala = leeEscala(texto);
      if (escala === null) throw new Error(`${campo.label}: escribe nivel y cantidad, como 1:2, 4:3.`);
      return typeof escala === 'number' ? { 1: escala } : escala;
    }
    return texto;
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
      // El formulario es largo: lleva al primer campo que falla
      const falla = this.config().campos.find((c) => this.form.get(c.key)?.invalid);
      document.getElementById(falla?.key ?? '')?.focus();
      return;
    }
    const datos = this.construirPayload();
    try {
      this.anadeAvanzados(datos);
    } catch (e) {
      this.error.set((e as Error).message);
      return;
    }
    this.guardando.set(true);
    this.error.set(null);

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
