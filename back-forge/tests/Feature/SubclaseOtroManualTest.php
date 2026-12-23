<?php

use App\Models\Clase;
use App\Models\Manual;
use App\Models\Subclass;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

function usuarioDePrueba(string $nombre, int $rol = 3): User
{
    return User::create(['username' => $nombre, 'email' => "$nombre@example.com", 'role_id' => $rol]);
}

function claseEnManual(string $codigo, User $dueno, bool $activo = true): Clase
{
    Manual::create([
        'manual_code' => $codigo, 'name' => "Manual $codigo", 'description' => 'x',
        'user_id' => $dueno->id, 'is_active' => $activo,
    ]);

    return Clase::create([
        'name' => "Clase $codigo", 'description' => 'x', 'hit_die' => 8,
        'spellcaster' => false, 'manual_code' => $codigo,
    ]);
}

beforeEach(function () {
    $this->yo = usuarioDePrueba('yo');
    $this->otro = usuarioDePrueba('otro');
    $this->mia = claseEnManual('MIO', $this->yo);
    $this->miaInactiva = claseEnManual('MIO_OFF', $this->yo, false);
    $this->ajena = claseEnManual('AJENO', $this->otro);
    $this->ajenaInactiva = claseEnManual('AJENO_OFF', $this->otro, false);
    Sanctum::actingAs($this->yo);

    $this->crear = fn (Clase $clase, string $manual = 'MIO') => $this->postJson('/api/Compedium/subclasses', [
        'name' => 'Sub', 'description' => 'x', 'clase_id' => $clase->id, 'manual_code' => $manual,
    ]);
});

test('puedo crear subclases de mis clases y de las de manuales activos de otros', function () {
    ($this->crear)($this->mia)->assertCreated();
    ($this->crear)($this->miaInactiva)->assertCreated();
    ($this->crear)($this->ajena)->assertCreated();
});

test('no puedo usar una clase de un manual ajeno desactivado', function () {
    ($this->crear)($this->ajenaInactiva)->assertUnprocessable()->assertJsonValidationErrors('clase_id');
});

test('un admin puede usar cualquier clase', function () {
    Sanctum::actingAs(usuarioDePrueba('admin', 1));
    ($this->crear)($this->ajenaInactiva)->assertCreated();
});

test('sigo sin poder escribir en un manual ajeno', function () {
    ($this->crear)($this->mia, 'AJENO')->assertForbidden();
});

test('puedo editar una subclase aunque se desactive el manual de su clase, pero no cambiarla a otra no usable', function () {
    $sub = Subclass::create(['name' => 'Sub', 'description' => 'x', 'clase_id' => $this->ajena->id, 'manual_code' => 'MIO']);
    Manual::find('AJENO')->update(['is_active' => false]);

    $this->putJson("/api/Compedium/subclasses/{$sub->id}", ['name' => 'Nuevo', 'clase_id' => $this->ajena->id])->assertOk();
    $this->putJson("/api/Compedium/subclasses/{$sub->id}", ['clase_id' => $this->ajenaInactiva->id])->assertUnprocessable();
});

test('el listado trae las usables y marca las que ya no lo son', function () {
    $codigos = fn ($r) => collect($r->json())->pluck('usable', 'manual_code')->sortKeys()->all();

    expect($codigos($this->getJson('/api/Compedium/clases/usables?manual_code=MIO')->assertOk()))
        ->toBe(['AJENO' => true, 'MIO' => true, 'MIO_OFF' => true]);

    Subclass::create(['name' => 'Sub', 'description' => 'x', 'clase_id' => $this->ajenaInactiva->id, 'manual_code' => 'MIO']);

    expect($codigos($this->getJson('/api/Compedium/clases/usables?manual_code=MIO')))
        ->toBe(['AJENO' => true, 'AJENO_OFF' => false, 'MIO' => true, 'MIO_OFF' => true]);
});

test('el listado requiere sesión', function () {
    $this->app['auth']->forgetGuards();
    $this->getJson('/api/Compedium/clases/usables')->assertUnauthorized();
});
