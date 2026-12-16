<?php

namespace App\Http\Middleware;

use App\Models\Manual;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * ? Solo el dueño de un manual (o un admin) puede crear, editar o borrar cosas dentro de él.
 * ? Uso en rutas:
 * ?   ->middleware('manual.owner')        -> el manual viene en la ruta {manual} o en el body (manual_code)
 * ?   ->middleware('manual.owner:Race')   -> además mira a qué manual pertenece la raza {id}
 */
class EnsureManualOwner
{
    private const ROL_ADMIN = 1;

    public function handle(Request $request, Closure $next, ?string $modelo = null): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json(['message' => 'No autenticado'], 401);
        }

        if ((int) $user->role_id === self::ROL_ADMIN) {
            return $next($request);
        }

        foreach ($this->codigosAfectados($request, $modelo) as $code) {
            $manual = Manual::find($code);
            // Si el manual no existe dejo que la validación del FormRequest devuelva el 422/404
            if ($manual && (int) $manual->user_id !== (int) $user->id) {
                return response()->json(['message' => 'Este manual no es tuyo'], 403);
            }
        }

        return $next($request);
    }

    /**
     * Todos los manual_code que toca la petición: el de la ruta, el del elemento que edito y el del body
     * (por si intentan mover un elemento a un manual ajeno).
     */
    private function codigosAfectados(Request $request, ?string $modelo): array
    {
        $codigos = [];

        $manual = $request->route('manual');
        if ($manual) {
            $codigos[] = $manual instanceof Manual ? $manual->manual_code : $manual;
        }

        if ($modelo && $request->route('id')) {
            $clase = 'App\\Models\\' . $modelo;
            $elemento = $clase::find($request->route('id'));
            if ($elemento) {
                $codigos[] = $elemento->manual_code;
            }
        }

        if ($request->filled('manual_code')) {
            $codigos[] = $request->input('manual_code');
        }

        return array_unique($codigos);
    }
}
