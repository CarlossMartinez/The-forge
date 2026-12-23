import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { AuthService } from './services/auth-service';

describe('App', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { usuario: signal(null), cargarUsuario: () => ({ subscribe: () => {} }) },
        },
      ],
    });
  });

  it('se crea', () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });

  it('enseña la barra con el nombre y el enlace para entrar', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const barra: HTMLElement = fixture.nativeElement.querySelector('app-navbar');

    expect(barra.textContent).toContain('El Compendio');
    expect(barra.querySelector('a[href="/login"]')).not.toBeNull();
  });
});
