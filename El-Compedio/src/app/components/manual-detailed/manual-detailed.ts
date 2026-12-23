import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CompedioService, ElementoSeccion } from './../../services/compedio-service';
import { AuthService } from '../../services/auth-service';
import { Clase } from '../../models/clase-interface';
import { ManualFull } from '../../models/manualFull-interface';
import { DatosConjuro } from '../../models/spell-interface';
import { ManualSection } from '../../shared/constantes/manualSection';
import { CARACTERISTICAS } from '../../shared/constantes/modificadores';
import { ordenSecciones, seccionesConfig } from '../../shared/constantes/seccionesConfig';
import { ManualType } from '../../shared/enums/manual-type.enum';
import { normalizar } from '../../shared/utils/texto';

// Campos que van en la ficha de cada elemento. El resto (nivel, dado de golpe...) va en el subtítulo
const CAMPOS_FICHA: Partial<Record<ManualSection, { key: string; label: string }[]>> = {
  spells: [
    { key: 'casting_time', label: 'Lanzamiento' },
    { key: 'range', label: 'Alcance' },
    { key: 'duration', label: 'Duración' },
    { key: 'components', label: 'Componentes' },
  ],
  items: [
    { key: 'weight', label: 'Peso' },
    { key: 'value', label: 'Valor' },
  ],
};

@Component({
  imports: [RouterLink],
  selector: 'app-manual-detailed',
  templateUrl: './manual-detailed.html',
})

/**
 * 
 * ? Porque tanto comentario en el codigo? Eso se pregunta el Carlos que haga mantenimiento a esto
 * ? Pues como dice Robe justo ahora a fecha del 25/08/2026 "Y es que soy maestro en la contradicción" Que sino me paso 3h revisando codigo sin entender
 */

export class ManualDetailed {
  private compedioService = inject(CompedioService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  readonly manual_code: string = this.route.snapshot.paramMap.get('manual_code') ?? '';
  readonly config = seccionesConfig;

  // ? Viene de la URL (?seccion=spells), así se puede compartir el enlace y funciona el botón atrás
  seccion = input<string>();

  // Esto llevará el manual entero
  manualFull = signal<ManualFull | null>(null);
  // Todas las clases: solo se piden si alguna subclase cuelga de una clase de otro manual
  private clasesDeOtros = signal<Clase[]>([]);

  // ! Tratado de cargado y errores
  cargando = signal<boolean>(true);
  error = signal<string | null>(null);

  // * Solo las secciones que tienen algo dentro
  secciones = computed(() => ordenSecciones.filter((s) => this.contar(s) > 0));

  // Si la URL no trae sección, o trae una vacía o inventada, enseño la primera que tenga contenido
  seccionActiva = computed<ManualSection | null>(() => {
    const secciones = this.secciones();
    return secciones.find((s) => s === this.seccion()) ?? secciones[0] ?? null;
  });

  // Al cambiar de sección la búsqueda se vacía sola
  busqueda = linkedSignal({ source: this.seccionActiva, computation: () => '' });

  elementos = computed<ElementoSeccion[]>(() => {
    const seccion = this.seccionActiva();
    if (!seccion) return [];
    const lista = [...this.lista(seccion)];
    // Los conjuros se consultan por nivel, el resto se queda en el orden del manual
    return seccion === 'spells'
      ? lista.sort(
          (a, b) =>
            Number(a['level']) - Number(b['level']) ||
            String(a['name']).localeCompare(String(b['name']), 'es'),
        )
      : lista;
  });

  filtrados = computed(() => {
    const texto = normalizar(this.busqueda());
    // "nivel 3" es el nivel del conjuro, no los que lo nombran en su descripción
    if (this.seccionActiva() === 'spells' && /^nivel \d$/.test(texto)) {
      return this.elementos().filter((e) => Number(e['level']) === Number(texto.slice(-1)));
    }
    return this.elementos().filter((e) =>
      normalizar(`${e['name']} ${this.subtitulo(e)} ${e['description']}`).includes(texto),
    );
  });

  // Un manual puede traer cientos de conjuros: se enseñan por partes
  readonly POR_PAGINA = 40;
  limite = linkedSignal({ source: () => `${this.seccionActiva()} ${this.busqueda()}`, computation: () => this.POR_PAGINA });
  visibles = computed(() => this.filtrados().slice(0, this.limite()));

  esMio = computed(() => {
    const user = this.auth.usuario();
    return !!user && Number(this.manualFull()?.user_id) === user.id;
  });

  constructor() {
    this.cargarManualFull();
  }

  /**
   * ? Para esta funcion "Necesito saber, dime tu Nombre (manual_code)"
   * El manual_code lo recuperamos de la ruta
   */
  cargarManualFull(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.compedioService.obtenerManualFull(this.manual_code).subscribe({
      next: (data) => {
        this.manualFull.set(data);
        this.cargando.set(false);
        if (data.subclasses.some((s) => !data.classes.some((c) => c.id === s.clase_id))) {
          this.cargarClasesDeOtros();
        }
      },
      error: (err: HttpErrorResponse) => {
        console.error('Error al obtener el manual completo', err);
        this.cargando.set(false);
        this.error.set(
          err.status === 404 ? 'Este manual no existe.' : 'No se ha podido cargar el manual.',
        );
      },
    });
  }

  // Si falla no pasa nada: esas subclases salen sin el nombre de su clase
  private cargarClasesDeOtros(): void {
    this.compedioService.obtenerClases().subscribe({
      next: (clases) => this.clasesDeOtros.set(clases),
      error: (err) => console.error('Error al obtener las clases de otros manuales', err),
    });
  }

  private lista(seccion: ManualSection): ElementoSeccion[] {
    return (this.manualFull()?.[seccion] as unknown as ElementoSeccion[] | undefined) ?? [];
  }

  contar(seccion: ManualSection): number {
    return this.lista(seccion).length;
  }

  // Lo más importante de cada elemento en una línea: "Nivel 3 · Evocation", "Subclase de Fighter"...
  subtitulo(elemento: ElementoSeccion): string {
    switch (this.seccionActiva()) {
      case 'classes': {
        const caracteristica = elemento['spellcasting_ability'];
        const conjuros = caracteristica ? `Lanza conjuros (${caracteristica})` : 'Lanza conjuros';
        return `Dado de golpe d${elemento['hit_die']}${elemento['spellcaster'] ? ` · ${conjuros}` : ''}`;
      }
      case 'subclasses':
        return this.subtituloSubclase(elemento['clase_id']);
      case 'subraces': {
        const raza = this.manualFull()?.races.find((r) => r.id === elemento['race_id']);
        return raza ? `Subraza de ${raza.name}` : '';
      }
      case 'spells':
        return `${Number(elemento['level']) === 0 ? 'Truco' : `Nivel ${elemento['level']}`} · ${elemento['school']}`;
      case 'items':
        return `${elemento['type']} · ${elemento['rarity']}`;
      default:
        return '';
    }
  }

  private subtituloSubclase(claseId: unknown): string {
    const propia = this.manualFull()?.classes.find((c) => c.id === claseId);
    if (propia) return `Subclase de ${propia.name}`;
    const ajena = this.clasesDeOtros().find((c) => c.id === claseId);
    return ajena ? `Subclase de ${ajena.name} (${ajena.manual_code})` : '';
  }

  ficha(elemento: ElementoSeccion): { label: string; valor: unknown }[] {
    const seccion = this.seccionActiva();
    const campos: { label: string; valor: unknown }[] = ((seccion && CAMPOS_FICHA[seccion]) || [])
      .map(({ key, label }) => ({ label, valor: elemento[key] }));
    if (seccion === 'spells') campos.push(...this.tirada(elemento['datos'] as DatosConjuro | null));
    return campos
      .filter(({ valor }) => valor !== null && valor !== undefined && valor !== '');
  }

  // Ataque, salvación y dados de un conjuro
  private tirada(datos: DatosConjuro | null | undefined): { label: string; valor: unknown }[] {
    if (!datos) return [];
    const salvacion = CARACTERISTICAS.find(([id]) => id === datos.salvacion)?.[1];
    const dano = [[datos.dano, datos.tipo_dano], [datos.dano2, datos.tipo_dano2]]
      .filter(([dados]) => dados)
      .map((parte) => parte.filter(Boolean).join(' '))
      .join(' + ');
    return [
      { label: 'Ataque', valor: datos.ataque && (datos.ataque === 'cuerpo' ? 'Cuerpo a cuerpo' : 'A distancia') },
      { label: 'Salvación', valor: salvacion },
      { label: 'Daño', valor: dano },
      { label: 'Curación', valor: datos.cura },
    ];
  }

  etiquetaTipo(tipo: ManualType): string {
    // El valor en BD es "Hombrew", pero al usuario le enseño "Homebrew"
    return tipo === ManualType.Homebrew ? 'Homebrew' : tipo;
  }
}
