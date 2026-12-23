<?php

use App\Models\Character;
use App\Models\User;
use App\Support\Dnd5e;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->seed();
    Sanctum::actingAs($this->yo = User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 2]));

    $this->id = fn (string $tabla, string $nombre) => DB::table($tabla)->where(['name' => $nombre, 'manual_code' => 'SRD_5E'])->value('id')
        ?? throw new Exception("No existe $nombre en $tabla");
    // Conjuros de la lista de una clase, sin los que se digan
    $this->lista = fn (string $clase, int $nivel, int $n, array $menos = []) => DB::table('spells')
        ->join('clase_spell', 'spell_id', '=', 'spells.id')->where(['clase_id' => ($this->id)('clases', $clase), 'level' => $nivel])
        ->whereNotIn('name', $menos)->orderBy('spells.id')->limit($n)->pluck('spells.id')->all();
    $this->cuerpo = fn (string $clase, array $stats = [], array $extra = []) => [
        'name' => 'Pj', 'clase_id' => ($this->id)('clases', $clase), 'suma_origen' => true,
        'stats' => DB::table('stats')->where('manual_code', 'PHB_5E')->get()
            ->map(fn ($s) => ['id' => $s->id, 'value' => $stats[Dnd5e::siglas($s->name)] ?? 10])->all(), ...$extra,
    ];
    // Personaje con clases ya puestas: [clase => [nivel, subclase]]
    $this->con = function (array $clases, array $stats) {
        $primera = array_key_first($clases);
        $id = $this->postJson('/api/characters', ($this->cuerpo)($primera, $stats, ['level' => array_sum(array_column($clases, 0))]))->assertCreated()->json('id');
        $pj = Character::find($id);
        $pj->clases()->sync(collect($clases)->mapWithKeys(fn ($c, $nombre) => [($this->id)('clases', $nombre) => [
            'level' => $c[0], 'subclass_id' => isset($c[1]) ? ($this->id)('subclasses', $c[1]) : null,
        ]])->all());

        return $pj;
    };
    $this->ficha = fn (int $id) => $this->getJson("/api/characters/$id")->assertOk()->json('character.ficha');
});

test('cada clase prepara lo que dicen las reglas', function (string $clase, int $nivel, array $stats, ?int $preparados, ?int $conocidos, int $trucos) {
    $pj = ($this->con)([$clase => [$nivel]], $stats);

    expect(($this->ficha)($pj->id)['conjuros'][0])->toMatchArray(['max_preparados' => $preparados, 'max_conocidos' => $conocidos, 'max_trucos' => $trucos]);
})->with([
    'clérigo 1'      => ['Clérigo', 1, ['WIS' => 16], 4, null, 3],
    'druida 5'       => ['Druida', 5, ['WIS' => 18], 9, null, 3],
    'mago 10'        => ['Mago', 10, ['INT' => 20], 15, null, 5],
    'mago torpe'     => ['Mago', 1, ['INT' => 6], 1, null, 3],
    'paladín 1'      => ['Paladín', 1, ['CHA' => 16], 0, null, 0],
    'paladín 2'      => ['Paladín', 2, ['CHA' => 16], 4, null, 0],
    'paladín 5'      => ['Paladín', 5, ['CHA' => 16], 5, null, 0],
    'bardo 10'       => ['Bardo', 10, ['CHA' => 18], null, 14, 4],
    'hechicero 11'   => ['Hechicero', 11, ['CHA' => 18], null, 12, 6],
    'brujo 9'        => ['Brujo', 9, ['CHA' => 18], null, 10, 3],
    'explorador 1'   => ['Explorador', 1, ['WIS' => 14], null, 0, 0],
    'explorador 5'   => ['Explorador', 5, ['WIS' => 14], null, 4, 0],
]);

test('no deja preparar más del máximo y quitar uno libera el sitio', function () {
    $pj = ($this->con)(['Mago' => [1]], ['INT' => 14]); // 2 + 1
    $ids = ($this->lista)('Mago', 1, 4);
    $pj->spells()->attach($ids, ['is_prepared' => false]);
    $url = "/api/characters/{$pj->id}/conjuros";

    foreach (array_slice($ids, 0, 3) as $id) {
        $this->putJson("$url/$id", ['preparado' => true])->assertOk();
    }
    $this->putJson("$url/{$ids[3]}", ['preparado' => true])->assertUnprocessable()->assertJsonValidationErrors("conjuros.{$ids[3]}");
    expect(($this->ficha)($pj->id)['conjuros'][0]['preparados'])->toBe(3)
        ->and((bool) $pj->spells()->find($ids[3])->pivot->is_prepared)->toBeFalse();

    $this->putJson("$url/{$ids[0]}", ['preparado' => false])->assertOk();
    $this->putJson("$url/{$ids[3]}", ['preparado' => true])->assertOk();
});

test('quien ya estaba pasado puede quitar conjuros', function () {
    $pj = ($this->con)(['Mago' => [1]], ['INT' => 10]); // 1
    $ids = ($this->lista)('Mago', 1, 3);
    $pj->spells()->attach($ids, ['is_prepared' => true]);

    $this->putJson("/api/characters/{$pj->id}/conjuros/{$ids[0]}", ['preparado' => false])->assertOk()
        ->assertJsonPath('character.ficha.conjuros.0.preparados', 2);
});

test('los conjuros de dominio llegan solos y no cuentan', function () {
    $propios = [($this->id)('spells', 'Bendición'), ($this->id)('spells', 'Curar heridas')];
    $elegidos = ($this->lista)('Clérigo', 1, 5, ['Bendición', 'Curar heridas']);
    $cuerpo = fn (int $n) => ($this->cuerpo)('Clérigo', ['WIS' => 16], [
        'subclass_id' => ($this->id)('subclasses', 'Dominio de la vida'),
        'conjuros' => array_map(fn ($id) => ['id' => $id, 'preparado' => true], array_slice($elegidos, 0, $n)),
    ]);

    $this->postJson('/api/characters', $cuerpo(5))->assertUnprocessable()->assertJsonValidationErrors('conjuros');
    $pj = $this->postJson('/api/characters', $cuerpo(4))->assertCreated()->json();
    $tipos = collect($pj['ficha']['grimorio'])->pluck('tipo', 'id');
    expect($pj['ficha']['conjuros'][0])->toMatchArray(['preparados' => 4, 'max_preparados' => 4])
        ->and($pj['spells'])->toHaveCount(6)
        ->and($tipos[$propios[0]])->toBe('siempre')->and($tipos[$propios[1]])->toBe('siempre');

    // En la subida de nivel no salen para elegir y llegan los del nivel 3
    $url = "/api/characters/{$pj['id']}/level-up";
    $clase = ($this->id)('clases', 'Clérigo');
    $this->postJson($url, ['nivel' => 2, 'clase_id' => $clase, 'hp_metodo' => 'media'])->assertOk();
    $o = $this->getJson($url)->assertOk()->json('hechizos');
    expect(array_column($o['siempre'], 'name'))->toEqualCanonicalizing(['Restablecimiento menor', 'Arma espiritual'])
        ->and(array_column($o['opciones'], 'name'))->not->toContain('Arma espiritual')
        ->and($o['preparados'])->toBe(['caracteristica' => 'WIS', 'antes' => 5, 'despues' => 6]);
    $this->postJson($url, ['nivel' => 3, 'clase_id' => $clase, 'hp_metodo' => 'media'])->assertOk();
    expect(collect($this->getJson("/api/characters/{$pj['id']}")->json('character.spells'))->pluck('name'))->toContain('Arma espiritual');
});

test('con varias clases cada una lleva su cuenta', function () {
    $pj = ($this->con)(['Clérigo' => [1], 'Mago' => [1]], ['WIS' => 14, 'INT' => 12]); // 3 y 2
    $mago = ($this->lista)('Mago', 1, 3, DB::table('spells')->join('clase_spell', 'spell_id', '=', 'spells.id')
        ->where('clase_id', ($this->id)('clases', 'Clérigo'))->pluck('name')->all());
    $pj->spells()->attach($mago, ['is_prepared' => false]);
    $url = "/api/characters/{$pj->id}/conjuros";

    $this->putJson("$url/{$mago[0]}", ['preparado' => true])->assertOk();
    $this->putJson("$url/{$mago[1]}", ['preparado' => true])->assertOk();
    // Aunque al clérigo le queden tres huecos
    $this->putJson("$url/{$mago[2]}", ['preparado' => true])->assertUnprocessable();
    expect(collect(($this->ficha)($pj->id)['conjuros'])->pluck('preparados', 'clase')->all())->toBe(['Clérigo' => 0, 'Mago' => 2]);
});

test('los conocidos están siempre listos y los de fuera de su lista no cuentan', function () {
    $pj = ($this->con)(['Hechicero' => [1]], ['CHA' => 16]);
    $propios = ($this->lista)('Hechicero', 1, 3);
    $ajeno = ($this->id)('spells', 'Curar heridas');
    $pj->spells()->attach([...$propios, $ajeno, ($this->id)('spells', 'Luz')], ['is_prepared' => false]);

    $f = ($this->ficha)($pj->id);
    expect($f['conjuros'][0])->toMatchArray(['conocidos' => 3, 'max_conocidos' => 2, 'trucos' => 1])
        ->and(collect($f['grimorio'])->every('listo'))->toBeTrue()
        ->and(collect($f['grimorio'])->firstWhere('id', $ajeno)['tipo'])->toBe('aparte');
});
