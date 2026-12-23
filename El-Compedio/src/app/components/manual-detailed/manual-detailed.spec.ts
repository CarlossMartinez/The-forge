import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ManualDetailed } from './manual-detailed';
import { AuthService } from '../../services/auth-service';
import { CompedioService } from '../../services/compedio-service';

const vacio = {
  manual_code: 'PHB', name: 'Handbook', description: 'x', system: 'DnD 5e', manual_type: 'Hombrew',
  is_active: true, user_id: 1, spells: [], races: [], subraces: [], feats: [], backgrounds: [],
  items: [], passives: [], stats: [], classes: [], subclasses: [],
};
const conjuro = (id: number, name: string, level: number) => ({
  id, name, level, description: 'x', school: 'Evocación', casting_time: '1 acción',
  duration: 'Instantánea', range: '45 m', components: 'V, S',
});
const completo = {
  ...vacio,
  classes: [{ id: 1, name: 'Mago', description: 'x', hit_die: 6, spellcaster: true, spellcasting_ability: 'INT' }],
  subclasses: [
    { id: 1, name: 'Evocador', description: 'x', clase_id: 1 },
    { id: 2, name: 'Colegio', description: 'x', clase_id: 9 },
  ],
  spells: [
    conjuro(1, 'Bola de fuego', 3), conjuro(2, 'Luz', 0), conjuro(3, 'Dardo mágico', 1),
    conjuro(4, 'Escudo', 1), conjuro(5, 'Volar', 3), conjuro(6, 'Deseo', 9),
  ],
};

describe('ManualDetailed', () => {
  let fixture: ComponentFixture<ManualDetailed>;
  const obtenerManualFull = vi.fn();
  const obtenerClases = vi.fn(() => of([{ id: 9, name: 'Bardo', manual_code: 'OTRO' }]));

  const crear = (seccion?: string, userId = 2) => {
    TestBed.configureTestingModule({
      imports: [ManualDetailed],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ manual_code: 'PHB' }) } } },
        { provide: AuthService, useValue: { usuario: signal({ id: userId }) } },
        { provide: CompedioService, useValue: { obtenerManualFull, obtenerClases } },
      ],
    });
    fixture = TestBed.createComponent(ManualDetailed);
    fixture.componentRef.setInput('seccion', seccion);
    fixture.detectChanges();
  };
  const texto = () => fixture.nativeElement.textContent as string;
  const nombres = () =>
    [...fixture.nativeElement.querySelectorAll('h3')].map((h: any) => h.textContent.trim());

  beforeEach(() => {
    obtenerClases.mockClear();
    obtenerManualFull.mockReset().mockReturnValue(of(completo));
  });

  it('enseña solo las secciones con contenido y abre la primera', () => {
    crear();
    const enlaces = [...fixture.nativeElement.querySelectorAll('nav a span:first-child')] as HTMLElement[];
    expect(enlaces.map((e) => e.textContent)).toEqual(['Clases', 'Subclases', 'Conjuros']);
    expect(nombres()).toEqual(['Mago']);
    expect(texto()).toContain('Dado de golpe d6 · Lanza conjuros (INT)');
  });

  it('abre la sección de la URL e ignora las que no valen', () => {
    crear('spells');
    expect(nombres()).toEqual(['Luz', 'Dardo mágico', 'Escudo', 'Bola de fuego', 'Volar', 'Deseo']);
    expect(texto()).toContain('Truco · Evocación');
    fixture.componentRef.setInput('seccion', 'inventada');
    fixture.detectChanges();
    expect(nombres()).toEqual(['Mago']);
  });

  it('dice de qué clase es cada subclase, también si es de otro manual', () => {
    crear('subclasses');
    expect(texto()).toContain('Subclase de Mago');
    expect(texto()).toContain('Subclase de Bardo (OTRO)');
  });

  it('busca en la sección y vacía la búsqueda al cambiar', () => {
    crear('spells');
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = 'magico';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(nombres()).toEqual(['Dardo mágico']);
    input.value = 'nivel 3';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(nombres()).toEqual(['Bola de fuego', 'Volar']);
    fixture.componentRef.setInput('seccion', 'subclasses');
    fixture.detectChanges();
    expect(nombres().length).toBe(2);
  });

  it('enseña lo que se tira con un conjuro', () => {
    const bola = { ...conjuro(1, 'Bola de fuego', 3), datos: { salvacion: 'DEX', dano: '8d6', tipo_dano: 'fuego' } };
    const rayo = { ...conjuro(2, 'Rayo guía', 1), datos: { ataque: 'distancia', dano: '4d6', tipo_dano: 'radiante' } };
    obtenerManualFull.mockReturnValue(of({ ...vacio, spells: [bola, rayo, conjuro(3, 'Luz', 0)] }));
    crear('spells');
    expect(texto()).toContain('Destreza');
    expect(texto()).toContain('8d6 fuego');
    expect(texto()).toContain('A distancia');
  });

  it('solo el dueño ve el botón de editar', () => {
    crear();
    expect(texto()).not.toContain('Editar manual');
    TestBed.resetTestingModule();
    crear(undefined, 1);
    expect(texto()).toContain('Editar manual');
  });

  it('avisa si el manual está vacío o no existe', () => {
    obtenerManualFull.mockReturnValue(of(vacio));
    crear();
    expect(texto()).toContain('todavía no tiene contenido');
    expect(obtenerClases).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    obtenerManualFull.mockReturnValue(throwError(() => ({ status: 404 })));
    crear();
    expect(texto()).toContain('Este manual no existe');
  });
});
