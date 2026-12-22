import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ManualesComponent } from './manuales-component';
import { AuthService } from '../../services/auth-service';
import { CompedioService } from '../../services/compedio-service';

const base = { system: 'DnD 5e', description: 'x', is_active: true, user_id: 1 };
const manuales = [
  { ...base, manual_code: 'CASA', name: 'Dragón casero', manual_type: 'Hombrew', user_id: 2 },
  { ...base, manual_code: 'PHB', name: 'Handbook', manual_type: 'Oficial' },
  { ...base, manual_code: 'OFF', name: 'Desactivado', manual_type: 'Oficial', is_active: false },
];

describe('ManualesComponent', () => {
  let fixture: ComponentFixture<ManualesComponent>;
  const obtenerManuales = vi.fn();

  const crear = () => {
    fixture = TestBed.createComponent(ManualesComponent);
    fixture.detectChanges();
  };
  const nombres = () =>
    [...fixture.nativeElement.querySelectorAll('h3')].map((h: any) => h.textContent.trim());
  const pulsar = (texto: string) => {
    const botones = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    botones.find((b) => b.textContent?.includes(texto))!.click();
    fixture.detectChanges();
  };
  const buscar = (texto: string) => {
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = texto;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  beforeEach(() => {
    obtenerManuales.mockReset().mockImplementation(() => of([...manuales]));
    const usuario = signal({ id: 2 });
    TestBed.configureTestingModule({
      imports: [ManualesComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { usuario, estaLogueado: () => true } },
        { provide: CompedioService, useValue: { obtenerManuales } },
      ],
    });
  });

  it('enseña los activos con los oficiales primero y enlaza a cada uno', () => {
    crear();
    expect(nombres()).toEqual(['Handbook', 'Dragón casero']);
    expect(fixture.nativeElement.querySelector('li a').getAttribute('href')).toBe('/manual/PHB');
  });

  it('marca solo los manuales del usuario', () => {
    crear();
    const tarjetas = [...fixture.nativeElement.querySelectorAll('li')] as HTMLElement[];
    expect(tarjetas.map((t) => t.textContent!.includes('Tuyo'))).toEqual([false, true]);
  });

  it('busca sin tener en cuenta las tildes y permite volver a ver todos', () => {
    crear();
    buscar('dragon');
    expect(nombres()).toEqual(['Dragón casero']);
    buscar('nada de nada');
    expect(nombres()).toEqual([]);
    pulsar('Ver todos');
    expect(nombres().length).toBe(2);
  });

  it('filtra por tipo', () => {
    crear();
    pulsar('Homebrew');
    expect(nombres()).toEqual(['Dragón casero']);
  });

  it('si falla la carga deja reintentar', () => {
    obtenerManuales.mockReturnValueOnce(throwError(() => new Error('caído')));
    crear();
    expect(fixture.nativeElement.textContent).toContain('No se han podido cargar');
    pulsar('Reintentar');
    expect(nombres().length).toBe(2);
  });
});
