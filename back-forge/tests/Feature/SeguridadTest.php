<?php

use App\Models\Manual;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialUser;

beforeEach(function () {
    DB::table('roles')->insertOrIgnore([['id' => 1, 'name' => 'admin'], ['id' => 2, 'name' => 'master'], ['id' => 3, 'name' => 'user']]);
});

function entraCon(array $datos): void
{
    $social = (new SocialUser())->setRaw($datos)->map([
        'id' => $datos['id'], 'nickname' => $datos['nickname'] ?? null, 'email' => $datos['email'],
    ]);
    Socialite::shouldReceive('driver->stateless->user')->andReturn($social);
}

it('no deja registrarse ni entrar con contraseña', function (string $metodo, string $ruta) {
    $this->$metodo($ruta, [
        'name' => 'x', 'email' => 'victima@example.com', 'password' => 'password', 'password_confirmation' => 'password',
    ])->assertNotFound();

    expect(User::count())->toBe(0);
})->with([['post', '/register'], ['post', '/login'], ['post', '/forgot-password'], ['post', '/reset-password'], ['patch', '/profile']]);

it('sin sesión la API responde 401 aunque no se pida JSON', function () {
    $this->get('/api/user')->assertUnauthorized();
});

it('no enlaza una cuenta con un correo de Google sin verificar', function () {
    $victima = User::create(['username' => 'victima', 'email' => 'victima@example.com', 'role_id' => 1]);
    entraCon(['id' => '99', 'email' => 'victima@example.com', 'email_verified' => false]);

    $this->get('/api/auth/google/callback')->assertRedirect(config('services.fronts.forge') . '/login?error=true');

    expect($victima->fresh()->google_id)->toBeNull()->and(DB::table('personal_access_tokens')->count())->toBe(0);
});

it('enlaza una cuenta con un correo de Google verificado', function () {
    $user = User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 3]);
    entraCon(['id' => '99', 'email' => 'yo@example.com', 'email_verified' => true]);

    $this->get('/api/auth/google/callback')->assertRedirectContains('/auth/callback?token=');

    expect($user->fresh()->google_id)->toBe('99');
});

it('el login con GitHub vuelve a la web desde la que se entró', function (string $ruta, string $app) {
    entraCon(['id' => 7, 'nickname' => 'yo', 'email' => 'yo@example.com']);

    $this->get("$ruta?state=$app")->assertRedirectContains(config("services.fronts.$app") . '/auth/callback?token=');

    expect(User::sole()->role_id)->toBe(3);
})->with(['/auth/github/callback', '/api/auth/github/callback'])->with(['forge', 'compedio']);

it('entrar con Google crea la cuenta y vuelve a la web desde la que se entró', function (string $app) {
    entraCon(['id' => '99', 'email' => 'yo@example.com', 'email_verified' => true]);

    $this->get("/api/auth/google/callback?state=$app")->assertRedirectContains(config("services.fronts.$app") . '/auth/callback?token=');

    expect(User::sole()->role_id)->toBe(3)->and(User::sole()->google_id)->toBe('99');
})->with(['forge', 'compedio']);

it('limita los intentos de login', function () {
    foreach (range(1, 30) as $_) {
        $this->getJson('/api/auth/github');
    }
    $this->getJson('/api/auth/github')->assertTooManyRequests();
});

it('un token deja de valer a los 30 días', function () {
    $user = User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 3]);
    $token = $user->createToken('t')->plainTextToken;

    $this->withToken($token)->getJson('/api/user')->assertOk();
    $this->travel(31)->days();
    $this->app['auth']->forgetGuards();
    $this->withToken($token)->getJson('/api/user')->assertUnauthorized();
});

it('un error interno no enseña la consulta SQL', function () {
    $user = User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 3]);
    Manual::create(['manual_code' => 'MIO', 'name' => 'Mío', 'description' => 'd', 'user_id' => $user->id]);

    $this->actingAs($user, 'sanctum')->deleteJson("/api/users/{$user->id}")
        ->assertJsonMissingPath('error')->assertJsonPath('msg', fn ($m) => !str_contains($m, 'SQL'));
});

it('el código de un manual solo admite letras, números, guiones y guiones bajos', function (string $codigo, int $estado) {
    $user = User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 3]);

    $this->actingAs($user, 'sanctum')
        ->postJson('/api/Compedium/manuals', ['manual_code' => $codigo, 'name' => 'n', 'description' => 'd'])
        ->assertStatus($estado);
})->with([['MIO_5E-2', 201], ['x,manual_code,user_id,1', 422], ['../otro', 422]]);

it('nadie entra como un usuario de ejemplo', function () {
    $ejemplo = User::create(['username' => 'dm', 'email' => 'dm99@example.com', 'role_id' => 1, 'github_id' => 1001234]);
    $real = User::create(['username' => 'yo', 'email' => 'yo@gmail.com', 'role_id' => 3, 'github_id' => 1005678]);

    (require database_path('migrations/2026_4_01_000039_quita_github_id_de_ejemplo.php'))->up();

    expect($ejemplo->fresh()->github_id)->toBeNull()
        ->and($real->fresh()->github_id)->toBe(1005678)
        ->and(collect(json_decode(file_get_contents(public_path('Data/users/users.json')), true))->pluck('github_id')->filter())->toBeEmpty();
});
