<?php

use App\Models\User;

// ? En los tests Laravel no valida el CSRF, así que se comprueba que la API no abre sesión por cookies
test('la API usa solo el token, sin sesión ni CSRF, también desde the-forge', function () {
    $user = User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 3]);
    $desdeForge = ['Origin' => 'http://localhost:3000'];

    $this->getJson('/api/user', $desdeForge)->assertUnauthorized();

    $this->withToken($user->createToken('t')->plainTextToken)
        ->getJson('/api/user', $desdeForge)
        ->assertOk()
        ->assertJsonPath('id', $user->id)
        ->assertCookieMissing('XSRF-TOKEN');
});
