import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ManualEditor } from './manual-editor';
import { AuthService } from '../../services/auth-service';
import { CompedioService } from '../../services/compedio-service';

const manual = {
  manual_code: 'MIO', name: 'Mi manual', description: 'x', system: 'DnD 5e', manual_type: 'Hombrew',
  is_active: true, user_id: 1, spells: [], races: [], subraces: [], feats: [], backgrounds: [],
  items: [], passives: [], stats: [],
  classes: [{ id: 1, name: 'Mago propio' }],
  subclasses: [
    { id: 10, name: 'Sub ajena', description: 'x', clase_id: 2 },
    { id: 11, name: 'Sub retirada', description: 'x', clase_id: 3 },
  ],
};

const clases = [
  { id: 1, name: 'Mago propio', manual_code: 'MIO', manual_name: 'Mi manual', usable: true },
  { id: 2, name: 'Bardo', manual_code: 'PHB', manual_name: 'Handbook', usable: true },
  { id: 3, name: 'Retirada', manual_code: 'OFF', manual_name: 'Desactivado', usable: false },
];

describe('ManualEditor: subclases de clases de otros manuales', () => {
  let fixture: ComponentFixture<ManualEditor>;
  const crearElemento = vi.fn(() => of({}));

  const pulsar = (texto: string, indice = 0) => {
    const botones = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    botones.filter((b) => b.textContent?.includes(texto))[indice].click();
    fixture.detectChanges();
  };
  const grupos = () =>
    [...fixture.nativeElement.querySelectorAll('#clase_id optgroup')].map((g: any) => [
      g.label,
      ...[...g.querySelectorAll('option')].map((o: any) => o.textContent.trim()),
    ]);

  beforeEach(() => {
    crearElemento.mockClear();
    TestBed.configureTestingModule({
      imports: [ManualEditor],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ manual_code: 'MIO' }) } } },
        { provide: AuthService, useValue: { usuario: signal({ id: 1 }) } },
        {
          provide: CompedioService,
          useValue: { obtenerManualFull: () => of(manual), obtenerClasesUsables: () => of(clases), crearElemento },
        },
      ],
    });
    fixture = TestBed.createComponent(ManualEditor);
    fixture.detectChanges();
    pulsar('Subclases');
  });

  it('agrupa las clases por manual, sin las que ya no se pueden usar', () => {
    pulsar('+ Añadir');
    expect(grupos()).toEqual([['Este manual', 'Mago propio'], ['Handbook (PHB)', 'Bardo']]);
  });

  it('crea la subclase en mi manual con la clase del otro', () => {
    pulsar('+ Añadir');
    const poner = (id: string, valor: string) => {
      const el = fixture.nativeElement.querySelector(`#${id}`);
      el.value = valor;
      el.dispatchEvent(new Event('input'));
    };
    poner('name', 'Colegio nuevo');
    poner('description', 'Descripción');
    const select = fixture.nativeElement.querySelector('#clase_id') as HTMLSelectElement;
    select.selectedIndex = [...select.options].findIndex((o) => o.text.trim() === 'Bardo');
    select.dispatchEvent(new Event('change'));
    pulsar('Guardar');
    expect(crearElemento).toHaveBeenCalledWith('subclasses', {
      manual_code: 'MIO', name: 'Colegio nuevo', description: 'Descripción', clase_id: 2,
    });
  });

  it('manda los efectos y los rasgos solo si se han puesto', () => {
    pulsar('Pasivas');
    pulsar('+ Añadir');
    for (const [id, valor] of [['name', 'Piel dura'], ['description', 'x']]) {
      const el = fixture.nativeElement.querySelector(`#${id}`);
      el.value = valor;
      el.dispatchEvent(new Event('input'));
    }
    pulsar('+ Añadir efecto');
    const cambia = (etiqueta: string, valor: string) => {
      const el = fixture.nativeElement.querySelector(`[aria-label="${etiqueta}"]`);
      el.value = valor;
      el.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    cambia('Efecto 1', 'ca');
    cambia('Valor', '1:1, 5:2');
    pulsar('Guardar');
    expect(crearElemento).toHaveBeenCalledWith('passives', {
      manual_code: 'MIO', name: 'Piel dura', description: 'x', modificadores: [{ tipo: 'ca', escala: { 1: 1, 5: 2 } }],
    });
  });

  it('al editar conserva la clase actual aunque su manual se haya desactivado', () => {
    pulsar('Editar', 1);
    const select = fixture.nativeElement.querySelector('#clase_id') as HTMLSelectElement;
    expect(select.selectedOptions[0].text.trim()).toBe('Retirada');
  });

  it('enseña de qué manual viene la clase en la lista', () => {
    expect(fixture.nativeElement.textContent).toContain('Bardo · Handbook (PHB)');
  });
});
