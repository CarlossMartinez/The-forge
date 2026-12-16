import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth-service';

/**
 * ? Equivalente a ProtectedRoute.jsx de the-forge: si no hay usuario, al login.
 */
export const authGuard: CanActivateFn = () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    return auth.cargarUsuario().pipe(
        map((user) => user ? true : router.createUrlTree(['/login']))
    );
};
