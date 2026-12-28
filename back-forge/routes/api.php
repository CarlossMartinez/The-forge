<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

use App\Http\Controllers\Api\userController;
use App\Models\User;
use App\Http\Controllers\Api\statController;
use App\Http\Controllers\Api\characterController;
use App\Models\Character;
use App\Http\Controllers\Api\itemController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\FormOptionsController;
use App\Http\Controllers\Api\subraceController;
use App\Http\Controllers\Api\subclassController;
use App\Http\Controllers\Api\backgroundController;
use App\Http\Controllers\Api\claseController;
use App\Http\Controllers\Api\manualController;
use App\Http\Controllers\Api\raceController;
use App\Http\Controllers\Api\spellController;
use App\Http\Controllers\Api\passiveController;
use App\Http\Controllers\Api\featController;
use App\Http\Controllers\Api\LevelUpController;
use App\Http\Controllers\Api\CreacionController;
use App\Http\Controllers\Api\FichaController;
use App\Http\Controllers\Api\DragonBallController;


// ruta de test para la api
Route::get('/test', function () {
    return response()->json(['message' => 'API is working!'], 200);
});
// para autenticar
Route::middleware('throttle:30,1')->group(function () {
    Route::get('/auth/github', [AuthController::class, 'redirectToGithub']);
    Route::get('/auth/github/callback', [AuthController::class, 'handleGithubCallback']);
    Route::get('/auth/google', [AuthController::class, 'redirectToGoogle']);
    Route::get('/auth/google/callback', [AuthController::class, 'handleGoogleCallback']);
});

// ================== COMPEDIUM ==================
// ? Las lecturas son públicas (El Compendio se puede consultar sin cuenta).
// ? Las escrituras requieren sesión (Sanctum) y ser el dueño del manual (middleware manual.owner).
Route::prefix('Compedium')->group(function () {
    // Rutas para MANUALS
    Route::get('/manuals', [manualController::class, 'index']);
    Route::get('/manuals/{manual_code}', [manualController::class, 'show']);
    Route::get('/manuals/user/{userId}', [manualController::class, 'getActiveManualsByUser']);
    Route::get('/manuals/full/{manual_code}', [manualController::class, 'fullManual']);

    // Rutas para FEATS
    Route::get('/feats', [featController::class, 'index']);
    Route::get('/feats/{id}', [featController::class, 'show']);
    Route::get('/feats/manual/{manual_code}', [featController::class, 'getFeatByManual']);

    // Rutas para Passives
    Route::get('/passives', [passiveController::class, 'index']);
    Route::get('/passives/{id}', [passiveController::class, 'show']);
    Route::get('/passives/manual/{manual_code}', [passiveController::class, 'getPassiveByManual']);

    // Rutas para Backgrounds
    Route::get('/backgrounds', [backgroundController::class, 'index']);
    Route::get('/backgrounds/{id}', [backgroundController::class, 'show']);
    Route::get('/backgrounds/manual/{manual_code}', [backgroundController::class, 'getBackgroundByManual']);

    // Rutas para Spells
    Route::get('/spells', [spellController::class, 'index']);
    Route::get('/spells/{id}', [spellController::class, 'show']);
    Route::get('/spells/manual/{manual_code}', [spellController::class, 'getSpellByManual']);

    // Rutas para razas
    Route::get('/races', [raceController::class, 'index']);
    Route::get('/races/{id}', [raceController::class, 'show']);
    Route::get('/races/manual/{manual_code}', [raceController::class, 'getRaceByManual']);

    // Rutas para subrazas
    Route::get('/subraces', [subraceController::class, 'index']);
    Route::get('/subraces/{id}', [subraceController::class, 'show']);
    Route::get('/subraces/manual/{manual_code}', [subraceController::class, 'getSubraceByManual']);

    // Rutas para clases
    Route::get('/clases', [claseController::class, 'index']);
    // ! Va antes de /clases/{id}, si no "usables" se interpreta como un id
    Route::get('/clases/usables', [claseController::class, 'usables'])->middleware('auth:sanctum');
    Route::get('/clases/{id}', [claseController::class, 'show']);
    Route::get('/clases/manual/{manual_code}', [claseController::class, 'getClaseByManual']);

    // Rutas para subclases
    Route::get('/subclasses', [subclassController::class, 'index']);
    Route::get('/subclasses/{id}', [subclassController::class, 'show']);
    Route::get('/subclasses/manual/{manual_code}', [subclassController::class, 'getSubclassByManual']);

    // Rutas para stats
    Route::get('/stats', [statController::class, 'index']);
    Route::get('/stats/{id}', [statController::class, 'show']);
    Route::get('/stats/manual/{manual_code}', [statController::class, 'getStatByManual']);

    // Rutas para items
    Route::get('/items', [itemController::class, 'index']);
    Route::get('/items/{id}', [itemController::class, 'show']);
    Route::get('/items/manual/{manual_code}', [itemController::class, 'getItemByManual']);

    Route::middleware('auth:sanctum')->group(function () {
        // MANUALS
        Route::post('/manuals', [manualController::class, 'store']);
        Route::middleware('manual.owner')->group(function () {
            Route::put('/manuals/{manual}', [manualController::class, 'update']);
            Route::delete('/manuals/{manual}', [manualController::class, 'destroy']);
            Route::patch('/manuals/disable/{manual}', [manualController::class, 'disable']);
            Route::patch('/manuals/enable/{manual}', [manualController::class, 'enable']);
        });

        // FEATS
        Route::post('/feats', [featController::class, 'store'])->middleware('manual.owner');
        Route::put('/feats/{id}', [featController::class, 'update'])->middleware('manual.owner:Feat');
        Route::delete('/feats/{id}', [featController::class, 'destroy'])->middleware('manual.owner:Feat');

        // Passives
        Route::post('/passives', [passiveController::class, 'store'])->middleware('manual.owner');
        Route::put('/passives/{id}', [passiveController::class, 'update'])->middleware('manual.owner:Passive');
        Route::delete('/passives/{id}', [passiveController::class, 'destroy'])->middleware('manual.owner:Passive');

        // Backgrounds
        Route::post('/backgrounds', [backgroundController::class, 'store'])->middleware('manual.owner');
        Route::put('/backgrounds/{id}', [backgroundController::class, 'update'])->middleware('manual.owner:Background');
        Route::delete('/backgrounds/{id}', [backgroundController::class, 'destroy'])->middleware('manual.owner:Background');

        // Spells
        Route::post('/spells', [spellController::class, 'store'])->middleware('manual.owner');
        Route::put('/spells/{id}', [spellController::class, 'update'])->middleware('manual.owner:Spell');
        Route::delete('/spells/{id}', [spellController::class, 'destroy'])->middleware('manual.owner:Spell');

        // razas
        Route::post('/races', [raceController::class, 'store'])->middleware('manual.owner');
        Route::put('/races/{id}', [raceController::class, 'update'])->middleware('manual.owner:Race');
        Route::delete('/races/{id}', [raceController::class, 'destroy'])->middleware('manual.owner:Race');

        // subrazas
        Route::post('/subraces', [subraceController::class, 'store'])->middleware('manual.owner');
        Route::put('/subraces/{id}', [subraceController::class, 'update'])->middleware('manual.owner:Subrace');
        Route::delete('/subraces/{id}', [subraceController::class, 'destroy'])->middleware('manual.owner:Subrace');

        // clases
        Route::post('/clases', [claseController::class, 'store'])->middleware('manual.owner');
        Route::put('/clases/{id}', [claseController::class, 'update'])->middleware('manual.owner:Clase');
        Route::delete('/clases/{id}', [claseController::class, 'destroy'])->middleware('manual.owner:Clase');

        // subclases
        Route::post('/subclasses', [subclassController::class, 'store'])->middleware('manual.owner');
        Route::put('/subclasses/{id}', [subclassController::class, 'update'])->middleware('manual.owner:Subclass');
        Route::delete('/subclasses/{id}', [subclassController::class, 'destroy'])->middleware('manual.owner:Subclass');

        // stats
        Route::post('/stats', [statController::class, 'store'])->middleware('manual.owner');
        Route::put('/stats/{id}', [statController::class, 'update'])->middleware('manual.owner:Stat');
        Route::delete('/stats/{id}', [statController::class, 'destroy'])->middleware('manual.owner:Stat');

        // items
        Route::post('/items', [itemController::class, 'store'])->middleware('manual.owner');
        Route::put('/items/{id}', [itemController::class, 'update'])->middleware('manual.owner:Item');
        Route::delete('/items/{id}', [itemController::class, 'destroy'])->middleware('manual.owner:Item');

    });
});

Route::bind('userUpdateDestroy', function ($value) {
    return is_numeric($value)
    ? User::findOrFail($value)
        : User::where('email', $value)->firstOrFail();
});

Route::bind('characterUpdateDestroy', function ($value) {
    return is_numeric($value)
    ? Character::findOrFail($value)
        : Character::where('name', $value)->firstOrFail();
});
// Testing de rutas


// Rutas para USERS
// Ficha compartida por enlace: solo lectura y sin iniciar sesión
Route::get('/compartidos/{token}', [FichaController::class, 'compartida'])->middleware('throttle:60,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    // Obtener usuario activo
    Route::get('/user', function (Request $request) {
        return $request->user();
        });

    Route::get('users/miId', function (Request $request) {
        return response()->json(['user_id' => $request->user()->id], 200);
        });
    // USERS
    Route::get('/users', [userController::class, 'index']);
    Route::get('/users/{id}', [userController::class, 'show']);
    Route::post('/users', [userController::class, 'store']);
    Route::put('/users/{userUpdateDestroy}', [userController::class, 'update']);
    Route::patch('/users/{userUpdateDestroy}', [userController::class, 'update']);
    Route::delete('/users/{userUpdateDestroy}', [userController::class, 'destroy']);
    Route::get('/users/characters/{id}', [userController::class, 'getCharactersByUserId']);
    Route::get('/characters', [characterController::class, 'index']);
    Route::get('/characters/{id}', [characterController::class, 'show']);
    // STATS
    Route::get('/stats', [statController::class, 'index']);
    Route::get('/stats/{id}', [statController::class, 'show']);
    Route::get('/stats/character/{id}', [statController::class, 'getStatsByCharacterId']);
    Route::get('/stats/DnD5e', [statController::class, 'getDnD5eStats']);
    Route::post('/stats/character/{id}', [statController::class, 'store'])->middleware('manual.owner');
    
    // CHARACTERS (operaciones de escritura siguen requiriendo auth)
    Route::post('/characters', [characterController::class, 'store']);
    Route::get('/characters/{id}/level-up', [LevelUpController::class, 'show']);
    Route::post('/characters/{id}/level-up', [LevelUpController::class, 'store']);
    Route::put('/characters/{characterUpdateDestroy}', [characterController::class, 'update']);
    // ? El PATCH lo usa el borrado antiguo: deshabilita el personaje
    Route::patch('/characters/{id}', [characterController::class, 'disable']);
    Route::delete('/characters/{id}', [characterController::class, 'disable']);

    // Creación por pasos
    Route::get('/creacion', [CreacionController::class, 'index']);
    Route::post('/creacion/ficha', [CreacionController::class, 'ficha']);
    Route::get('/creacion/clase', [CreacionController::class, 'clase']);

    // El manual de Dragon Ball, para consultarlo
    Route::get('/dragon-ball', [DragonBallController::class, 'index']);

    // Lo que se hace con la ficha durante la partida. Solo el dueño o un admin (ver FichaController)
    Route::controller(FichaController::class)->prefix('/characters/{id}')->whereNumber('id')->group(function () {
        Route::put('/elecciones', 'elecciones');
        Route::post('/descanso', 'descanso');
        Route::post('/espacios', 'espacios');
        Route::post('/objetos', 'anadeObjeto');
        Route::put('/objetos/{objeto}', 'cambiaObjeto');
        Route::delete('/objetos/{objeto}', 'quitaObjeto');
        Route::get('/conjuros-disponibles', 'conjurosDisponibles');
        Route::post('/conjuros', 'anadeConjuro');
        Route::put('/conjuros/{conjuro}', 'preparaConjuro');
        Route::delete('/conjuros/{conjuro}', 'quitaConjuro');
        Route::put('/poder', 'poder');
        Route::post('/duplicar', 'duplica');
        Route::post('/compartir', 'comparte');
        Route::delete('/compartir', 'dejaDeCompartir');
    });
    
    // ITEMS
    Route::get('/items', [itemController::class, 'index']);
    Route::get('/items/{id}', [itemController::class, 'show']);
    
    Route::get('/form-options', [FormOptionsController::class, 'index']);
    Route::get('/races',       [FormOptionsController::class, 'races']);
    Route::get('/subraces',    [FormOptionsController::class, 'subraces']);
    Route::get('/backgrounds', [FormOptionsController::class, 'backgrounds']);
    Route::get('/classes',     [FormOptionsController::class, 'classes']);
    Route::get('/subclasses',  [FormOptionsController::class, 'subclasses']);
    Route::get('/manuals',     [FormOptionsController::class, 'manuals']);
    
    // Compedio

       
});