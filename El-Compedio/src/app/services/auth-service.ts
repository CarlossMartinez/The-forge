import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, of, tap, catchError, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { API } from '../shared/API/api';
import { User } from '../models/user-interface';

export type ProveedorOAuth = 'github' | 'google';

/**
 * ? Mismo flujo que the-forge (AuthContext.jsx), pero en Angular con signals:
 * ? 1. Pido al back la URL del proveedor (GET /auth/github o /auth/google) y redirijo
 * ? 2. El back hace el callback, crea el token Sanctum y me redirige a /auth/callback?token=...
 * ? 3. Guardo el token en localStorage y cargo el usuario con GET /user
 */
@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private http = inject(HttpClient);
    private router = inject(Router);

    // ! Misma key que usa the-forge, así si comparten dominio la sesión es la misma
    static readonly TOKEN_KEY = 'token';

    usuario = signal<User | null>(null);
    estaLogueado = computed(() => this.usuario() !== null);

    get token(): string | null {
        return localStorage.getItem(AuthService.TOKEN_KEY);
    }

    /**
     * Pide al back la url de OAuth y manda al usuario allí
     * @param proveedor github o google
     */
    login(proveedor: ProveedorOAuth): Observable<void> {
        const ruta = proveedor === 'github' ? API.AUTH.GITHUB : API.AUTH.GOOGLE;
        // ? app=compedio le dice al back que el callback tiene que volver a El-Compedio y no a the-forge
        return this.http.get<{ url: string }>(`${environment.apiUrl}${ruta}`, { params: { app: 'compedio' } }).pipe(
            map(({ url }) => { window.location.href = url; })
        );
    }

    // Lo llama AuthCallback cuando el back nos devuelve el token
    guardarToken(token: string): void {
        localStorage.setItem(AuthService.TOKEN_KEY, token);
    }

    /**
     * Carga el usuario activo. Si no hay token o es inválido devuelve null.
     * La usa el guard, por eso nunca lanza error.
     */
    cargarUsuario(): Observable<User | null> {
        if (!this.token) {
            this.usuario.set(null);
            return of(null);
        }
        if (this.usuario()) return of(this.usuario());

        return this.http.get<User>(`${environment.apiUrl}${API.AUTH.ME}`).pipe(
            tap((user) => this.usuario.set(user)),
            catchError((err: HttpErrorResponse) => {
                // Un corte de red o un fallo del servidor no cierra la sesión
                if (err.status > 0 && err.status < 500) this.limpiarSesion();
                return of(null);
            })
        );
    }

    logout(): void {
        this.http.post(`${environment.apiUrl}${API.AUTH.LOGOUT}`, {}).subscribe({
            // Pase lo que pase en el back, en el front cierro sesión
            complete: () => this.cerrarSesionLocal(),
            error: () => this.cerrarSesionLocal(),
        });
    }

    limpiarSesion(): void {
        localStorage.removeItem(AuthService.TOKEN_KEY);
        this.usuario.set(null);
    }

    private cerrarSesionLocal(): void {
        this.limpiarSesion();
        this.router.navigate(['/login']);
    }
}
