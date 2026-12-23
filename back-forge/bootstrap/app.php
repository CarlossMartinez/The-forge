<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // ! No añadir EnsureFrontendRequestsAreStateful: los fronts entran con token Bearer, no con cookies,
        // ! y ese middleware hace que los POST desde localhost:3000 fallen con "CSRF token mismatch".
        // Comprueba que el manual que se edita es del usuario logueado (El-Compedio)
        $middleware->alias([
            'manual.owner' => \App\Http\Middleware\EnsureManualOwner::class,
        ]);
        // No hay página de login en el back: sin sesión la API responde 401
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(function ($request, $e) {
            return $request->is('api/*');
        });
        // ? Las FK son "restrict": si borro una raza con subrazas (o algo que usa un personaje)
        // ? Postgres lanza 23503. En vez de un 500 devuelvo un 409 con un mensaje entendible.
        $exceptions->render(function (\Illuminate\Database\QueryException $e, $request) {
            if ($request->is('api/*') && $e->getCode() === '23503') {
                return response()->json([
                    'message' => 'No se puede borrar porque otros elementos dependen de él (subrazas, subclases, personajes...)',
                ], 409);
            }
        });
    })->create();