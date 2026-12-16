import { HttpErrorResponse } from '@angular/common/http';

/**
 * ? Saca un mensaje legible del error que devuelve Laravel.
 * ? Si es un 422 de validación junta los mensajes de cada campo.
 */
export function mensajeDeError(err: unknown, porDefecto = 'Ha ocurrido un error'): string {
    if (!(err instanceof HttpErrorResponse)) return porDefecto;
    const body = err.error as { message?: string, errors?: Record<string, string[]> } | null;

    if (err.status === 0) return 'No se puede conectar con el servidor';
    if (err.status === 401) return 'Tu sesión ha caducado, vuelve a iniciar sesión';
    if (err.status === 403) return 'No tienes permiso para hacer esto';
    if (body?.errors) return Object.values(body.errors).flat().join(' · ');
    // Laravel devuelve un 500 con "Integrity constraint violation" si hay FK restrict
    if (err.status === 500 && body?.message?.includes('constraint')) {
        return 'No se puede borrar porque otros elementos dependen de él (por ejemplo, subclases de esta clase)';
    }
    return body?.message ?? porDefecto;
}
