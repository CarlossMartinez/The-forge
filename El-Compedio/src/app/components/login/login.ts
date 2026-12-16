import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AuthService, ProveedorOAuth } from '../../services/auth-service';
import { mensajeDeError } from '../../shared/utils/errores';

@Component({
  selector: 'app-login',
  templateUrl: './login.html',
})
export class Login {
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  // Si el back nos devuelve ?error=true desde el callback lo enseñamos
  error = signal<string | null>(
    this.route.snapshot.queryParamMap.get('error') ? 'No se ha podido iniciar sesión, inténtalo de nuevo' : null
  );
  cargando = signal<ProveedorOAuth | null>(null);

  entrar(proveedor: ProveedorOAuth): void {
    this.cargando.set(proveedor);
    this.error.set(null);
    this.auth.login(proveedor).subscribe({
      error: (err) => {
        this.cargando.set(null);
        this.error.set(mensajeDeError(err, `No se ha podido conectar con ${proveedor}`));
      },
    });
  }
}
