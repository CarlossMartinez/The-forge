import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CompedioService } from '../../services/compedio-service';
import { AuthService } from '../../services/auth-service';
import { ManualType } from '../../shared/enums/manual-type.enum';
import { ManualPayload } from '../../models/manual-interface';
import { mensajeDeError } from '../../shared/utils/errores';

/**
 * ? Un solo formulario para CREAR (/editor/nuevo) y EDITAR (/editor/:manual_code/editar) un manual.
 * ? Si en la ruta viene manual_code, estoy editando.
 * ? Las validaciones copian StoreManualRequest + los tamaños de la migración de manuals.
 */
@Component({
  selector: 'app-manual-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './manual-form.html',
})
export class ManualForm {
  private fb = inject(FormBuilder);
  private compedioService = inject(CompedioService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  // null = creando, string = editando ese manual
  manualCode: string | null = this.route.snapshot.paramMap.get('manual_code');

  cargando = signal<boolean>(false);
  guardando = signal<boolean>(false);
  error = signal<string | null>(null);

  readonly tipos = [
    { valor: ManualType.Homebrew, etiqueta: 'Homebrew' },
    { valor: ManualType.Oficial, etiqueta: 'Oficial' },
    { valor: ManualType.Premium, etiqueta: 'Premium' },
  ];

  form = this.fb.nonNullable.group({
    // Solo letras, números, guiones y guiones bajos: va en la URL
    manual_code: ['', [Validators.required, Validators.maxLength(255), Validators.pattern(/^[A-Za-z0-9_-]+$/)]],
    name: ['', [Validators.required, Validators.maxLength(50)]],
    description: ['', [Validators.required, Validators.maxLength(1000)]],
    system: ['DnD 5e', [Validators.required, Validators.maxLength(50)]],
    manual_type: [ManualType.Homebrew, Validators.required],
    is_active: [true],
  });

  // Mientras no toquen el código a mano, lo genero a partir del nombre
  private codigoEditadoAMano = false;

  constructor() {
    if (this.manualCode) {
      // ! La PK es manual_code y otras tablas la referencian con FK restrict: no se puede cambiar
      this.form.controls.manual_code.disable();
      this.cargarManual(this.manualCode);
    } else {
      this.form.controls.name.valueChanges.subscribe((nombre) => {
        if (!this.codigoEditadoAMano) {
          this.form.controls.manual_code.setValue(this.generarCodigo(nombre), { emitEvent: false });
        }
      });
    }
  }

  get esEdicion(): boolean {
    return this.manualCode !== null;
  }

  marcarCodigoManual(): void {
    this.codigoEditadoAMano = true;
  }

  private cargarManual(code: string): void {
    this.cargando.set(true);
    this.compedioService.obtenerManual(code).subscribe({
      next: (manual) => {
        // ? Solo el dueño puede editarlo
        if (Number(manual.user_id) !== this.auth.usuario()?.id) {
          this.router.navigate(['/editor']);
          return;
        }
        this.form.patchValue(manual);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(mensajeDeError(err, 'No se ha podido cargar el manual'));
      },
    });
  }

  /**
   * "Guía del Aventurero" -> "GUIA_DEL_AVENTURERO"
   */
  private generarCodigo(nombre: string): string {
    return nombre
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .trim().toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 50);
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.error.set(null);

    const datos = this.form.getRawValue();

    const peticion = this.esEdicion
      ? this.compedioService.editarManual(this.manualCode!, {
          name: datos.name,
          description: datos.description,
          system: datos.system,
          manual_type: datos.manual_type,
          is_active: datos.is_active,
        })
      : this.compedioService.crearManual({ ...datos, user_id: this.auth.usuario()?.id } as ManualPayload);

    peticion.subscribe({
      next: (res) => {
        this.guardando.set(false);
        // Al crear, voy directamente al editor para empezar a añadir clases, razas...
        this.router.navigate(['/editor', res.manual?.manual_code ?? this.manualCode ?? datos.manual_code]);
      },
      error: (err) => {
        this.guardando.set(false);
        this.error.set(mensajeDeError(err, 'No se ha podido guardar el manual'));
      },
    });
  }

  // Helper para el template: ¿enseño el error de este campo?
  invalido(campo: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }
}
