<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    foreach ([1 => 'admin', 2 => 'user'] as $id => $nombre) {
        DB::table('roles')->insert(['id' => $id, 'name' => $nombre]);
    }
    $crea = fn (string $nombre, int $rol) => User::create(['username' => $nombre, 'email' => "$nombre@example.com", 'role_id' => $rol]);
    [$this->admin, $this->yo, $this->otro] = [$crea('jefe', 1), $crea('yo', 2), $crea('otro', 2)];
});

test('un usuario normal no ve, crea, cambia ni borra a otros', function () {
    Sanctum::actingAs($this->yo);

    $this->getJson('/api/users')->assertForbidden();
    $this->getJson("/api/users/{$this->otro->id}")->assertForbidden();
    $this->postJson('/api/users', ['username' => 'x', 'email' => 'x@example.com', 'role_id' => 1])->assertForbidden();
    foreach ([$this->otro->id, $this->otro->email] as $clave) {
        $this->putJson("/api/users/$clave", ['username' => 'robado'])->assertForbidden();
        $this->patchJson("/api/users/$clave", ['role_id' => 1])->assertForbidden();
        $this->deleteJson("/api/users/$clave")->assertForbidden();
    }
    expect($this->otro->fresh())->username->toBe('otro')->role_id->toBe(2);
});

test('nadie se hace admin ni se cambia el correo por su cuenta', function (array $datos) {
    Sanctum::actingAs($this->yo);

    $this->putJson("/api/users/{$this->yo->id}", $datos)->assertUnprocessable();
    expect($this->yo->fresh())->role_id->toBe(2)->email->toBe('yo@example.com')->github_id->toBeNull();
})->with([[['role_id' => 1]], [['email' => 'nuevo@example.com']], [['github_id' => 7]]]);

test('cada uno puede ver, cambiar el nombre y borrar su cuenta', function () {
    Sanctum::actingAs($this->yo);

    $this->getJson("/api/users/{$this->yo->id}")->assertOk()->assertJsonPath('username', 'yo');
    $this->putJson("/api/users/{$this->yo->id}", ['username' => 'nuevo'])->assertOk();
    expect($this->yo->fresh()->username)->toBe('nuevo');
    $this->deleteJson("/api/users/{$this->yo->id}")->assertOk();
    expect(User::find($this->yo->id))->toBeNull()->and(User::count())->toBe(2);
});

test('un admin sigue gestionando a todos', function () {
    Sanctum::actingAs($this->admin);

    $this->getJson('/api/users')->assertOk()->assertJsonCount(3);
    $this->postJson('/api/users', ['username' => 'x', 'email' => 'x@example.com', 'role_id' => 2])->assertCreated();
    $this->putJson("/api/users/{$this->otro->email}", ['role_id' => 1])->assertOk();
    expect($this->otro->fresh()->role_id)->toBe(1);
    $this->deleteJson("/api/users/{$this->otro->id}")->assertOk();
    expect(User::find($this->otro->id))->toBeNull();
});

test('sin sesión no se entra', fn () => $this->getJson('/api/users')->assertUnauthorized());
