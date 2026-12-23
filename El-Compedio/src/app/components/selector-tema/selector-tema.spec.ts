import { TestBed } from '@angular/core/testing';
import { SelectorTema } from './selector-tema';

describe('SelectorTema', () => {
  beforeEach(() => localStorage.removeItem('tema'));
  afterEach(() => {
    localStorage.removeItem('tema');
    delete window.aplicaTema;
  });

  async function crea() {
    const fixture = TestBed.createComponent(SelectorTema);
    await fixture.whenStable();
    return fixture.nativeElement.querySelector('select') as HTMLSelectElement;
  }

  function elige(select: HTMLSelectElement, valor: string) {
    select.value = valor;
    select.dispatchEvent(new Event('change'));
  }

  it('sin nada guardado sigue al sistema', async () => {
    expect((await crea()).value).toBe('');
  });

  it('recuerda lo elegido', async () => {
    localStorage.setItem('tema', 'claro');
    expect((await crea()).value).toBe('claro');
  });

  it('guarda y aplica el cambio, y vuelve al sistema', async () => {
    const aplica = vi.fn();
    window.aplicaTema = aplica;
    const select = await crea();

    elige(select, 'oscuro');
    expect(localStorage.getItem('tema')).toBe('oscuro');

    elige(select, '');
    expect(localStorage.getItem('tema')).toBeNull();
    expect(aplica).toHaveBeenCalledTimes(2);
  });
});
