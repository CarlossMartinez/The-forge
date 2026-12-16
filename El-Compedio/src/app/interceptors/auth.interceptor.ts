import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth-service';
import { environment } from '../../environments/environment';

/**
 * ? Equivalente al interceptor de axios de the-forge/src/api.js:
 * ? añade el Bearer token a cada petición a NUESTRA api y, si el token caduca (401), limpia y manda al login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const token = auth.token;

    // Solo mando el token a mi back, nunca a otras urls
    const esMiApi = req.url.startsWith(environment.apiUrl);
    const peticion = token && esMiApi
        ? req.clone({ setHeaders: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
        : req;

    return next(peticion).pipe(
        catchError((err: HttpErrorResponse) => {
            if (err.status === 401 && esMiApi && token) {
                auth.limpiarSesion();
                router.navigate(['/login']);
            }
            return throwError(() => err);
        })
    );
};
