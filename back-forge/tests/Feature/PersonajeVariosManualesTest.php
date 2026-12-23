<?php

use App\Models\Character;
use App\Models\Clase;
use App\Models\Manual;
use App\Models\Passive;
use App\Models\Race;
use App\Models\Subclass;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->yo = User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 3]);
    $otro = User::create(['username' => 'otro', 'email' => 'otro@example.com', 'role_id' => 3]);

    foreach (['A' => [$this->yo, true], 'B' => [$otro, true], 'C' => [$otro, true], 'OFF' => [$otro, false]] as $codigo => [$dueno, $activo]) {
        Manual::create(['manual_code' => $codigo, 'name' => "Manual $codigo", 'description' => 'x', 'user_id' => $dueno->id, 'is_active' => $activo]);
    }

    $this->clase = fn (string $m) => Clase::create(['name' => "Clase $m", 'description' => 'x', 'hit_die' => 8, 'spellcaster' => false, 'manual_code' => $m]);
    $this->raza = fn (string $m) => Race::forceCreate(['name' => "Raza $m", 'description' => 'x', 'manual_code' => $m]);
    $this->claseA = ($this->clase)('A');
    $this->razaB = ($this->raza)('B');
    $this->subB = Subclass::create(['name' => 'Sub B', 'description' => 'x', 'clase_id' => $this->claseA->id, 'manual_code' => 'B']);

    Sanctum::actingAs($this->yo);
    $this->crear = fn (array $extra = []) => $this->postJson('/api/characters', [
        'name' => 'Pj', 'alignment' => 'Neutral', 'user_id' => $this->yo->id,
        'hp_max' => 8, 'hp_current' => 8, 'clase_id' => $this->claseA->id, ...$extra,
    ]);
    $this->codigos = fn (int $id) => DB::table('character_manual')->where('character_id', $id)->orderBy('manual_code')->pluck('manual_code')->all();
});

test('combina manuales elegidos con los de lo que usa', function () {
    $id = ($this->crear)(['description' => '', 'manual_codes' => ['C'], 'race_id' => $this->razaB->id])->assertCreated()->json('id');

    expect(($this->codigos)($id))->toBe(['A', 'B', 'C'])
        ->and(Character::find($id)->manual_code)->toBe('C');

    $this->getJson("/api/users/characters/{$this->yo->id}")->assertOk()->assertJsonCount(3, 'characters.0.manuals');
});

test('apunta también el manual de la subclase, y sin elegir manual el principal es el de la clase', function () {
    $id = ($this->crear)(['level' => 3, 'subclass_id' => $this->subB->id])->assertCreated()->json('id');

    expect(($this->codigos)($id))->toBe(['A', 'B'])->and(Character::find($id)->manual_code)->toBe('A');
});

test('sigue aceptando un solo manual_code', function () {
    $id = ($this->crear)(['manual_code' => 'A'])->assertCreated()->json('id');
    expect(($this->codigos)($id))->toBe(['A']);
});

test('no deja usar manuales ajenos desactivados ni su contenido', function () {
    ($this->crear)(['manual_codes' => ['A', 'OFF']])->assertUnprocessable()->assertJsonValidationErrors('manual_codes.1');
    ($this->crear)(['race_id' => ($this->raza)('OFF')->id])->assertUnprocessable()->assertJsonValidationErrors('race_id');
    ($this->crear)(['clase_id' => ($this->clase)('OFF')->id])->assertUnprocessable()->assertJsonValidationErrors('clase_id');
    expect(Character::count())->toBe(0);
});

test('las opciones solo traen contenido de manuales usables', function () {
    ($this->raza)('OFF');
    $r = $this->getJson('/api/form-options')->assertOk();
    expect(collect($r->json('races'))->pluck('manual_code')->all())->toBe(['B'])
        ->and(collect($r->json('manuals'))->pluck('manual_code')->sort()->values()->all())->toBe(['A', 'B', 'C']);
});

test('al actualizar se cambian los manuales pero no se pierden los que están en uso', function () {
    $id = ($this->crear)(['manual_codes' => ['C'], 'race_id' => $this->razaB->id])->json('id');
    Manual::find('B')->update(['is_active' => false]);

    $this->putJson("/api/characters/$id", ['manual_codes' => ['B'], 'race_id' => $this->razaB->id])->assertOk();
    expect(($this->codigos)($id))->toBe(['A', 'B'])->and(Character::find($id)->manual_code)->toBe('B');

    $this->putJson("/api/characters/$id", ['name' => 'Otro'])->assertOk();
    expect(($this->codigos)($id))->toBe(['A', 'B']);
});

test('no se puede borrar un manual que un personaje usa como secundario', function () {
    $id = ($this->crear)(['manual_code' => 'C'])->assertCreated()->json('id');

    $this->deleteJson('/api/Compedium/manuals/A')->assertConflict();
    $this->assertDatabaseHas('character_clase', ['character_id' => $id, 'clase_id' => $this->claseA->id]);
});

test('la migración rellena los personajes que ya existían', function () {
    $id = ($this->crear)(['level' => 3, 'manual_code' => 'C', 'race_id' => $this->razaB->id, 'subclass_id' => $this->subB->id])->json('id');
    $migracion = require database_path('migrations/2026_4_01_000035_create_character_manual_table.php');
    $migracion->down();
    $migracion->up();

    expect(($this->codigos)($id))->toBe(['A', 'B', 'C']);
});

test('no puedo editar el personaje de otro', function () {
    $id = ($this->crear)()->json('id');
    Sanctum::actingAs(User::where('username', 'otro')->first());

    $this->putJson("/api/characters/$id", ['manual_codes' => ['C']])->assertForbidden();
    expect(($this->codigos)($id))->toBe(['A']);
});

test('al crear el personaje se asignan las pasivas de su subclase, y su manual', function () {
    $pasiva = Passive::forceCreate(['name' => 'Pasiva C', 'description' => 'x', 'manual_code' => 'C']);
    $this->subB->passives()->attach($pasiva);

    $conSubclase = ($this->crear)(['level' => 3, 'subclass_id' => $this->subB->id])->assertCreated();
    expect($conSubclase->json('passives.*.id'))->toBe([$pasiva->id])
        ->and(($this->codigos)($conSubclase->json('id')))->toBe(['A', 'B', 'C']);

    expect(($this->crear)()->assertCreated()->json('passives'))->toBe([]);
});
