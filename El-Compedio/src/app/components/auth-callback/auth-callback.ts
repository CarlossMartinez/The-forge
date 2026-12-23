import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../services/auth-service';

/**
 * ? Aquí aterriza el usuario después de GitHub/Google: /auth/callback?token=...
 * ? Igual que AuthCallback.jsx en the-forge.
 */
@Component({
  selector: 'app-auth-callback',
  template: `<p class="flex min-h-[70vh] items-center justify-center text-stone-400" role="status">Iniciando sesión…</p>`,
})
export class AuthCallback {
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  constructor() {
    const params = this.route.snapshot.queryParamMap;
    const token = params.get('token');

    if (params.get('error') || !token) {
      this.router.navigate(['/login'], { queryParams: { error: true } });
      return;
    }

    this.auth.guardarToken(token);
    this.auth.cargarUsuario().subscribe((user) => {
      // replaceUrl para que el token no se quede en el historial del navegador
      this.router.navigate([user ? '/editor' : '/login'], { replaceUrl: true, queryParams: user ? {} : { error: true } });
    });
  }
}
