import { Injectable} from '@angular/core';
import{HttpClient} from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { Manual, ManualPayload } from '../models/manual-interface';
import { Clase } from '../models/clase-interface';
import { environment } from '../../environments/environment';
import { API } from '../shared/API/api';
import { ManualFull } from '../models/manualFull-interface';
import { ClaseUsable } from '../models/clase-interface';
import { ManualSection } from '../shared/constantes/manualSection';

// ? Las tablas de las secciones solo tienen en común el id, el resto lo define seccionesConfig
export type ElementoSeccion = { id: number, [campo: string]: unknown };

@Injectable({
    providedIn: 'root'
})

export class CompedioService {
    constructor(private http: HttpClient) {}

    private url(ruta: string): string {
        return `${environment.apiUrl}${ruta}`;
    }

    // ! Cuando no hay manuales el back devuelve {message: '...'} en vez de [], así que lo normalizo
    private comoArray<T>(data: T[] | { message: string }): T[] {
        return Array.isArray(data) ? data : [];
    }

    // ================== MANUALES ==================

    obtenerManuales() : Observable<Manual[]> {
        return this.http.get<Manual[] | { message: string }> (this.url(API.MANUALS.GETALL)).pipe(
            map((data) => this.comoArray(data))
        );
    }

    /**
     * ? Saco todos y filtro por usuario en vez de usar /manuals/user/{id},
     * ? porque ese endpoint solo devuelve los ACTIVOS y en el editor quiero ver también los desactivados.
     */
    obtenerManualesDeUsuario(userId : number) : Observable<Manual[]> {
        return this.obtenerManuales().pipe(
            map((manuales) => manuales.filter((m) => Number(m.user_id) === userId))
        );
    }

    obtenerManual(manual_code : string) : Observable<Manual> {
        return this.http.get<Manual> (this.url(`${API.MANUALS.BASE}/${manual_code}`));
    }

    obtenerManualFull(manual_code : string) : Observable<ManualFull> {
        return this.http.get<ManualFull> (this.url(`${API.MANUALS.GETFULL}/${manual_code}`));
    }

    crearManual(manual : ManualPayload) : Observable<{ message: string, manual: Manual }> {
        return this.http.post<{ message: string, manual: Manual }>(this.url(API.MANUALS.BASE), manual);
    }

    editarManual(manual_code : string, manual : Partial<ManualPayload>) : Observable<{ message: string, manual: Manual }> {
        return this.http.put<{ message: string, manual: Manual }>(this.url(`${API.MANUALS.BASE}/${manual_code}`), manual);
    }

    eliminarManual(manual_code : string) : Observable<{ message: string }> {
        return this.http.delete<{ message: string }>(this.url(`${API.MANUALS.BASE}/${manual_code}`));
    }

    // activo = true -> enable, false -> disable
    cambiarEstadoManual(manual_code : string, activo : boolean) : Observable<{ message: string }> {
        const ruta = activo ? API.MANUALS.ENABLE : API.MANUALS.DISABLE;
        return this.http.patch<{ message: string }>(this.url(`${ruta}/${manual_code}`), {});
    }

    // ================== SECCIONES (clases, razas, subrazas...) ==================
    // * Todas comparten el mismo CRUD, así que con la key de la sección saco la ruta de API.SECTIONS

    obtenerClasesUsables(manual_code : string) : Observable<ClaseUsable[]> {
        return this.http.get<ClaseUsable[]>(this.url(API.CLASES_USABLES), { params: { manual_code } });
    }

    crearElemento(seccion : ManualSection, datos : Record<string, unknown>) : Observable<unknown> {
        return this.http.post(this.url(API.SECTIONS[seccion]), datos);
    }

    editarElemento(seccion : ManualSection, id : number, datos : Record<string, unknown>) : Observable<unknown> {
        return this.http.put(this.url(`${API.SECTIONS[seccion]}/${id}`), datos);
    }

    eliminarElemento(seccion : ManualSection, id : number) : Observable<unknown> {
        return this.http.delete(this.url(`${API.SECTIONS[seccion]}/${id}`));
    }

    // Todas las clases de todos los manuales, sin necesidad de sesión
    obtenerClases() : Observable<Clase[]> {
        return this.http.get<Clase[]>(this.url(API.SECTIONS.classes));
    }
}
