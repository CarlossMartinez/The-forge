<?php

use App\Models\Manual;
use App\Models\Stat;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    foreach ([1 => 'admin', 2 => 'user'] as $id => $nombre) {
        DB::table('roles')->insert(['id' => $id, 'name' => $nombre]);
    }
    foreach (['jefe' => 1, 'yo' => 2, 'otro' => 2] as $nombre => $rol) {
        $this->$nombre = User::create(['username' => $nombre, 'email' => "$nombre@example.com", 'role_id' => $rol]);
        Manual::create(['manual_code' => $nombre, 'name' => $nombre, 'description' => 'x', 'user_id' => $this->$nombre->id]);
    }
    $this->datos = fn (string $manual) => ['name' => 'Suerte', 'description' => 'x', 'manual_code' => $manual];
});

test('no se añaden características a un manual ajeno', function (string $ruta) {
    Sanctum::actingAs($this->yo);

    $this->postJson($ruta, ($this->datos)('otro'))->assertForbidden();
    expect(Stat::count())->toBe(0);
    $this->postJson($ruta, ($this->datos)('yo'))->assertCreated();

    Sanctum::actingAs($this->jefe);
    $this->postJson($ruta, ($this->datos)('otro'))->assertCreated();
})->with(['/api/stats/character/1', '/api/Compedium/stats']);

test('no se cambia una característica ajena mandando su id en el body', function () {
    Sanctum::actingAs($this->yo);
    $mia = Stat::create(($this->datos)('yo'));
    $ajena = Stat::create(($this->datos)('otro'));

    $this->putJson("/api/Compedium/stats/{$ajena->id}", ['name' => 'Robada'])->assertForbidden();
    $this->putJson("/api/Compedium/stats/{$mia->id}", ['id' => $ajena->id, 'name' => 'Nueva'])->assertOk();
    expect($ajena->fresh()->name)->toBe('Suerte')->and($mia->fresh()->name)->toBe('Nueva');
});

test('toda escritura del Compendio, salvo crear un manual, exige ser su dueño', function () {
    $sinProteger = collect(app('router')->getRoutes()->getRoutes())
        ->filter(fn ($r) => array_diff($r->methods(), ['GET', 'HEAD', 'OPTIONS']))
        ->filter(fn ($r) => str_starts_with($r->uri(), 'api/Compedium') || str_starts_with($r->uri(), 'api/stats'))
        ->reject(fn ($r) => collect($r->gatherMiddleware())->contains(fn ($m) => is_string($m) && str_starts_with($m, 'manual.owner')))
        ->map(fn ($r) => $r->uri())->values()->all();

    expect($sinProteger)->toBe(['api/Compedium/manuals']);
});
