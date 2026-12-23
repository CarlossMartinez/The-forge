import { Component, input, linkedSignal, output } from '@angular/core';
import {
  CARACTERISTICAS, ELEGIBLES, HABILIDADES, Modificador, OpcionElegible, Par, TIPOS, TipoModificador, escribeEscala, leeEscala,
} from '../../shared/constantes/modificadores';

/**
 * ? Lista de lo que un elemento cambia en la ficha. Cada cambio emite la lista entera.
 * ? Se usa a sí mismo para los modificadores de cada opción que puede elegir el jugador.
 */
@Component({
  selector: 'app-editor-modificadores',
  templateUrl: './editor-modificadores.html',
})
export class EditorModificadores {
  lista = input.required<Modificador[]>();
  // En las clases y subclases se puede retrasar a un nivel de esa clase
  deClase = input<boolean>(false);
  // Dentro de una opción no se puede volver a elegir
  dentroDeOpcion = input<boolean>(false);
  cambio = output<Modificador[]>();

  // Se actualiza en el acto: al salir de un campo pulsando un botón llegan dos cambios seguidos,
  // y el segundo tiene que partir del primero aunque lista() aún no haya vuelto
  actual = linkedSignal(() => this.lista());

  private envia(lista: Modificador[]): void {
    this.actual.set(lista);
    this.cambio.emit(lista);
  }

  readonly caracteristicas = CARACTERISTICAS;
  readonly elegibles = ELEGIBLES;
  readonly escribe = escribeEscala;

  tipos(): readonly TipoModificador[] {
    return this.dentroDeOpcion() ? TIPOS.filter((t) => t.id !== 'elige') : TIPOS;
  }

  tipo(m: Modificador): TipoModificador | undefined {
    return TIPOS.find((t) => t.id === m.tipo);
  }

  objetivos(m: Modificador): readonly Par[] {
    const objetivos = this.tipo(m)?.objetivos;
    return Array.isArray(objetivos) ? objetivos : [];
  }

  pon(i: number, campos: Partial<Modificador>): void {
    this.envia(this.actual().map((m, j) => (j === i ? this.limpia({ ...m, ...campos }) : m)));
  }

  private limpia(m: Modificador): Modificador {
    return Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined && v !== '' && v !== false)) as unknown as Modificador;
  }

  anade(): void {
    this.envia([...this.actual(), this.nuevo('caracteristica')]);
  }

  quita(i: number): void {
    this.envia(this.actual().filter((_, j) => j !== i));
  }

  // Al cambiar de tipo se empieza de cero: el objetivo anterior no vale para el nuevo
  cambiaTipo(i: number, tipo: string): void {
    const nivel = this.actual()[i].nivel;
    this.envia(this.actual().map((m, j) => (j === i ? this.limpia({ ...this.nuevo(tipo), nivel }) : m)));
  }

  private nuevo(id: string): Modificador {
    if (id === 'elige') {
      // La clave identifica lo que eligió cada personaje aunque luego se reordene la lista
      return { tipo: id, clave: Math.random().toString(36).slice(2, 10), titulo: 'Habilidades', que: 'habilidad', cantidad: 1 };
    }
    const tipo = TIPOS.find((t) => t.id === id);
    const primero = Array.isArray(tipo?.objetivos) ? tipo.objetivos[0][0] : undefined;
    return this.limpia({ tipo: id, objetivo: primero, valor: tipo?.valor ? 1 : undefined });
  }

  ponValor(i: number, texto: string): void {
    const valor = leeEscala(texto);
    this.pon(i, typeof valor === 'number' ? { valor, escala: undefined } : { valor: undefined, escala: valor ?? undefined });
  }

  numero(texto: string): number | undefined {
    return texto === '' ? undefined : Math.trunc(Number(texto));
  }

  // ---------- "El jugador elige" ----------

  // Lo que se puede marcar; sin marcar nada se elige entre todo
  marcables(m: Modificador): readonly Par[] {
    if (m.que === 'habilidad' || m.que === 'pericia') return HABILIDADES;
    return m.que === 'caracteristica' || m.que === 'salvacion' ? CARACTERISTICAS : [];
  }

  marcada(m: Modificador, id: string): boolean {
    return ((m.opciones ?? []) as string[]).includes(id);
  }

  alterna(i: number, id: string): void {
    const actuales = (this.actual()[i].opciones ?? []) as string[];
    const opciones = actuales.includes(id) ? actuales.filter((o) => o !== id) : [...actuales, id];
    this.pon(i, { opciones: opciones.length ? opciones : undefined });
  }

  cambiaQue(i: number, que: string): void {
    this.pon(i, { que, valor: que === 'caracteristica' ? 1 : undefined, opciones: que === 'opcion' ? [{ nombre: 'Opción 1' }] : undefined });
  }

  textos(m: Modificador): string {
    return ((m.opciones ?? []) as string[]).join('\n');
  }

  ponTextos(i: number, texto: string): void {
    const opciones = texto.split('\n').map((t) => t.trim()).filter(Boolean);
    this.pon(i, { opciones: opciones.length ? opciones : undefined });
  }

  alternativas(m: Modificador): OpcionElegible[] {
    return (m.opciones ?? []) as OpcionElegible[];
  }

  ponAlternativa(i: number, k: number, campos: Partial<OpcionElegible>): void {
    this.pon(i, { opciones: this.alternativas(this.actual()[i]).map((o, j) => (j === k ? { ...o, ...campos } : o)) });
  }

  anadeAlternativa(i: number): void {
    const opciones = this.alternativas(this.actual()[i]);
    this.pon(i, { opciones: [...opciones, { nombre: `Opción ${opciones.length + 1}` }] });
  }

  quitaAlternativa(i: number, k: number): void {
    this.pon(i, { opciones: this.alternativas(this.actual()[i]).filter((_, j) => j !== k) });
  }
}
