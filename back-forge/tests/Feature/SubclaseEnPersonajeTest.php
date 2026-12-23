<?php

use App\Models\Clase;
use App\Models\Manual;
use App\Models\Subclass;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->user = User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 3]);
    Manual::create(['manual_code' => 'M', 'name' => 'Manual', 'description' => 'x', 'user_id' => $this->user->id]);
    $this->clase = Clase::create(['name' => 'Clase', 'description' => 'x', 'hit_die' => 8, 'spellcaster' => false, 'manual_code' => 'M']);
    $this->sub = Subclass::create(['name' => 'Sub', 'description' => 'x', 'clase_id' => $this->clase->id, 'manual_code' => 'M']);
    Sanctum::actingAs($this->user);
});

test('las opciones del formulario dicen de qué clase es cada subclase', function () {
    $esperada = ['id' => $this->sub->id, 'name' => 'Sub', 'clase_id' => $this->clase->id, 'manual_code' => 'M'];

    $this->getJson('/api/subclasses')->assertOk()->assertExactJson([$esperada]);
    $this->getJson('/api/form-options')->assertOk()->assertJsonPath('subclasses', [$esperada]);
});

test('se crea el personaje con la subclase elegida', function () {
    $id = $this->postJson('/api/characters', [
        'name' => 'Pj', 'alignment' => 'Neutral', 'user_id' => $this->user->id, 'manual_code' => 'M',
        'level' => 3, 'hp_max' => 8, 'hp_current' => 8, 'clase_id' => $this->clase->id, 'subclass_id' => $this->sub->id,
    ])->assertCreated()->json('id');

    $this->assertDatabaseHas('character_clase', [
        'character_id' => $id, 'clase_id' => $this->clase->id, 'subclass_id' => $this->sub->id,
    ]);
});
