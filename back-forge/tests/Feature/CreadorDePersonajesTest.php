<?php

use App\Models\Character;
use App\Models\User;
use App\Support\Dnd5e;
use App\Support\Modificadores;
use Database\Seeders\SrdSeeder;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->seed();
    $this->yo = User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 2]);
    Sanctum::actingAs($this->yo);

    $this->id = fn (string $tabla, string $nombre) => DB::table($tabla)->where(['name' => $nombre, 'manual_code' => 'SRD_5E'])->value('id')
        ?? throw new Exception("No existe $nombre en $tabla");
    $this->stats = fn (array $valores) => DB::table('stats')->where('manual_code', 'PHB_5E')->get()
        ->map(fn ($s) => ['id' => $s->id, 'value' => $valores[Dnd5e::siglas($s->name)] ?? 10])->all();
    $this->crear = fn (string $clase, array $stats = [], array $extra = []) => $this->postJson('/api/characters', [
        'name' => 'Pj', 'clase_id' => ($this->id)('clases', $clase), 'suma_origen' => true, 'stats' => ($this->stats)($stats), ...$extra,
    ]);
    $this->ver = fn (int $id) => $this->getJson("/api/characters/$id")->assertOk()->json('character');
});

test('el SRD tiene modificadores correctos y se puede volver a sembrar sin repetir nada', function () {
    foreach (['races', 'subraces', 'backgrounds', 'clases', 'subclasses', 'feats', 'items', 'passives'] as $tabla) {
        foreach (DB::table($tabla)->whereNotNull('modificadores')->get() as $fila) {
            expect(Modificadores::error(json_decode($fila->modificadores, true)))->toBeNull("$tabla: {$fila->name}");
        }
    }
    $cuenta = fn () => collect(['clases', 'spells', 'items', 'passives', 'clase_passive', 'clase_spell', 'race_passive', 'subclass_spell'])
        ->mapWithKeys(fn ($t) => [$t => DB::table($t)->count()])->all();
    $antes = $cuenta();
    $this->seed(SrdSeeder::class);

    expect($cuenta())->toBe($antes)
        ->and(DB::table('spells')->where('manual_code', 'SRD_5E')->count())->toBe(319)
        ->and(DB::table('clases')->where('manual_code', 'SRD_5E')->count())->toBe(12);
});

test('las opciones de creación traen razas, clases y equipo', function () {
    $datos = $this->getJson('/api/creacion')->assertOk()->json();
    $guerrero = collect($datos['clases'])->firstWhere('name', 'Guerrero');

    expect($datos['caracteristicas'])->toHaveCount(6)
        ->and($guerrero['equipo'])->not->toBeEmpty()
        ->and(collect($datos['razas'])->firstWhere('name', 'Enano')['subrazas'])->toHaveCount(1)
        ->and(collect($datos['trasfondos'])->firstWhere('name', 'Acólito')['datos']['oro'])->toBe(15);

    $hechizos = $this->getJson('/api/creacion/clase?clase_id=' . ($this->id)('clases', 'Mago'))->assertOk()->json('hechizos');
    expect($hechizos)->toMatchArray(['modo' => 'spellbook', 'trucos' => 3, 'conjuros' => 6]);
});

test('la ficha de un enano guerrero sale con todo calculado', function () {
    $clase = ($this->id)('clases', 'Guerrero');
    $pj = ($this->crear)('Guerrero', ['STR' => 15, 'DEX' => 14, 'CON' => 13, 'WIS' => 12], [
        'race_id' => ($this->id)('races', 'Enano'),
        'subrace_id' => ($this->id)('subraces', 'Enano de las colinas'),
        'background_id' => ($this->id)('backgrounds', 'Acólito'),
        'elecciones' => ["clase:$clase:habilidades" => ['atletismo', 'percepcion'], "clase:$clase:estilo" => ['Defensa']],
        'equipo' => [
            ['id' => ($this->id)('items', 'Cota de malla'), 'equipado' => true],
            ['id' => ($this->id)('items', 'Escudo'), 'equipado' => true],
            ['id' => ($this->id)('items', 'Espada larga'), 'equipado' => true],
        ],
    ])->assertCreated()->json();
    $f = $pj['ficha'];

    expect($f['caracteristicas']['CON'])->toMatchArray(['valor' => 15, 'mod' => 2])
        ->and($f['caracteristicas']['WIS']['valor'])->toBe(13)
        ->and($f['hp_max'])->toBe(10 + 2 + 1)
        ->and($pj['hp_current'])->toBe(13)
        ->and($f['ca']['total'])->toBe(16 + 2 + 1)
        ->and($f['velocidad'])->toBe(25)
        ->and($f['habilidades']['atletismo']['bono'])->toBe(4)
        ->and($f['habilidades']['religion']['grado'])->toBe(1)
        ->and($f['salvaciones']['STR']['bono'])->toBe(4)
        ->and($f['ataques'][0])->toMatchArray(['nombre' => 'Espada larga', 'ataque' => 4, 'dano' => '1d8', 'dano_bono' => 2, 'competente' => true])
        ->and($f['resistencias'])->toContain('Veneno')
        ->and(collect($f['elecciones'])->where('pendientes', '>', 0)->pluck('titulo')->sort()->values()->all())->toBe(['Herramienta de artesano', 'Idiomas']);
});

test('la vista previa da los mismos números que el personaje guardado y no guarda nada', function () {
    $datos = [
        'clase_id' => ($this->id)('clases', 'Hechicero'), 'subclass_id' => ($this->id)('subclasses', 'Linaje dracónico'),
        'race_id' => ($this->id)('races', 'Semielfo'), 'background_id' => ($this->id)('backgrounds', 'Acólito'),
        'elecciones' => ['raza:' . ($this->id)('races', 'Semielfo') . ':caracteristicas' => ['DEX', 'CON']],
        'stats' => ($this->stats)(['CHA' => 15, 'DEX' => 14, 'CON' => 13]),
        'equipo' => [['id' => ($this->id)('items', 'Daga'), 'cantidad' => 2, 'equipado' => true]],
    ];
    $previa = $this->postJson('/api/creacion/ficha', $datos)->assertOk()->json('ficha');
    expect(Character::where('user_id', $this->yo->id)->count())->toBe(0)
        ->and($previa['hp_max'])->toBe(6 + 2 + 1)
        ->and($previa['ca']['total'])->toBe(13 + 2);

    $guardada = $this->postJson('/api/characters', ['name' => 'Pj', 'suma_origen' => true, ...$datos])->assertCreated()->json('ficha');
    expect($guardada)->toBe($previa);
});

test('el bárbaro y el monje calculan su CA sin armadura', function () {
    $stats = ['DEX' => 14, 'CON' => 16, 'WIS' => 16];
    $ca = fn ($clase) => ($this->crear)($clase, $stats, ['equipo' => [['id' => ($this->id)('items', 'Escudo'), 'equipado' => true]]])
        ->assertCreated()->json('ficha.ca.total');

    expect($ca('Bárbaro'))->toBe(10 + 2 + 3 + 2)
        ->and($ca('Monje'))->toBe(10 + 2 + 2) // con escudo pierde la Sabiduría
        ->and(($this->crear)('Monje', $stats)->json('ficha.ca.total'))->toBe(15);
});

test('las clases del SRD suben de 1 a 20', function (string $clase) {
    $pj = ($this->crear)($clase, ['STR' => 15, 'DEX' => 15, 'CON' => 14, 'INT' => 15, 'WIS' => 15, 'CHA' => 15])->assertCreated()->json();
    $url = "/api/characters/{$pj['id']}";
    $claseId = ($this->id)('clases', $clase);

    for ($nivel = 2; $nivel <= 20; $nivel++) {
        $o = $this->getJson("$url/level-up?clase_id=$claseId")->assertOk()->json();
        $datos = ['nivel' => $nivel, 'clase_id' => $claseId, 'hp_metodo' => 'media'];
        if ($o['subclase']['elegir']) {
            $datos['subclass_id'] = $o['subclase']['opciones'][0]['id'];
        }
        if ($o['mejora']['elegir']) {
            $puntos = [];
            $faltan = 2;
            foreach ($o['mejora']['caracteristicas'] as $c) {
                if (($n = min($faltan, 20 - $c['value'])) > 0) {
                    $puntos[] = ['id' => $c['id'], 'puntos' => $n];
                    $faltan -= $n;
                }
            }
            $datos['mejora'] = ['caracteristicas' => $puntos];
        }
        if ($o['hechizos']) {
            $de = fn (bool $trucos, ?int $n) => collect($o['hechizos']['opciones'])->filter(fn ($h) => ($h['level'] === 0) === $trucos)->take($n ?? 0)->pluck('id');
            $datos['hechizos'] = $de(true, $o['hechizos']['trucos'])->concat($de(false, $o['hechizos']['conjuros']))->all();
        }
        $this->postJson("$url/level-up", $datos)->assertOk();
    }

    $pj = ($this->ver)($pj['id']);
    // Se eligen todas las opciones que quedan
    foreach ($pj['ficha']['elecciones'] as $e) {
        $actual = collect(($this->ver)($pj['id'])['ficha']['elecciones'])->firstWhere('clave', $e['clave']);
        $this->putJson("$url/elecciones", ['clave' => $e['clave'], 'elegido' => array_slice(array_column($actual['opciones'], 'id'), 0, $actual['cantidad'])])->assertOk();
    }
    $pj = ($this->ver)($pj['id']);

    expect($pj['level'])->toBe(20)
        ->and(collect($pj['ficha']['elecciones'])->sum('pendientes'))->toBe(0)
        ->and($pj['ficha']['competencia'])->toBe(6)
        ->and($pj['subclass_name'])->not->toBeNull()
        ->and(count($pj['passives']))->toBeGreaterThan(5);
})->with([
    ['Bárbaro'], ['Bardo'], ['Brujo'], ['Clérigo'], ['Druida'], ['Explorador'],
    ['Guerrero'], ['Hechicero'], ['Mago'], ['Monje'], ['Paladín'], ['Pícaro'],
]);

test('gasta espacios y recursos y los recupera con los descansos', function () {
    $clase = ($this->id)('clases', 'Clérigo');
    $id = ($this->crear)('Clérigo', ['WIS' => 16, 'CON' => 14], ['level' => 3, 'hp_max' => 24, 'hp_current' => 4])->assertCreated()->json('id');
    $url = "/api/characters/$id";

    $this->postJson("$url/espacios", ['nivel' => 1, 'cambio' => 1])->assertOk()->assertJsonPath('character.spell_slots.0.used', 1);
    $this->postJson("$url/espacios", ['nivel' => 5, 'cambio' => 1])->assertUnprocessable();
    $this->putJson($url, ['recursos_gastados' => ['Canalizar divinidad' => 1], 'estados' => ['lista' => ['Envenenado'], 'agotamiento' => 2]])->assertOk();

    $r = $this->postJson("$url/descanso", ['tipo' => 'corto', 'dados' => [$clase => 2]])->assertOk()->json();
    expect($r['recuperado'])->toBeGreaterThanOrEqual(6)
        ->and($r['character']['ficha']['dados_golpe'][0]['gastados'])->toBe(2)
        ->and($r['character']['ficha']['recursos'][0]['gastados'])->toBe(0)
        ->and($r['character']['spell_slots'][0]['used'])->toBe(1);
    $this->postJson("$url/descanso", ['tipo' => 'corto', 'dados' => [$clase => 2]])->assertUnprocessable();

    $pj = $this->postJson("$url/descanso", ['tipo' => 'largo'])->assertOk()->json('character');
    expect($pj['hp_current'])->toBe(24)
        ->and($pj['spell_slots'][0]['used'])->toBe(0)
        ->and($pj['estados']['agotamiento'])->toBe(1)
        ->and($pj['ficha']['dados_golpe'][0]['gastados'])->toBe(1);
});

test('el inventario cambia la CA y solo deja una armadura puesta', function () {
    $id = ($this->crear)('Guerrero', ['DEX' => 14])->json('id');
    $url = "/api/characters/$id/objetos";
    $cuero = ($this->id)('items', 'Armadura de cuero');
    $placas = ($this->id)('items', 'Armadura de placas');

    $this->postJson($url, ['item_id' => $cuero])->assertOk();
    $this->postJson($url, ['item_id' => $placas])->assertOk();
    $this->putJson("$url/$cuero", ['equipado' => true])->assertOk()->assertJsonPath('character.ficha.ca.total', 13);
    $pj = $this->putJson("$url/$placas", ['equipado' => true])->assertOk()->json('character');
    expect($pj['ficha']['ca']['total'])->toBe(18)
        ->and(collect($pj['items'])->where('is_equipped', true))->toHaveCount(1);

    $this->deleteJson("$url/$placas")->assertOk()->assertJsonPath('character.ficha.ca.total', 12);
});

test('aprende, prepara y quita conjuros', function () {
    $id = ($this->crear)('Mago', ['INT' => 16], ['conjuros' => [['id' => ($this->id)('spells', 'Luz')]]])->assertCreated()->json('id');
    $url = "/api/characters/$id";
    $disponible = collect($this->getJson("$url/conjuros-disponibles")->assertOk()->json())->firstWhere('level', 1);

    $this->postJson("$url/conjuros", ['spell_id' => $disponible['id']])->assertOk();
    $pj = $this->putJson("$url/conjuros/{$disponible['id']}", ['preparado' => true])->assertOk()->json('character');
    expect(collect($pj['spells'])->firstWhere('id', $disponible['id'])['is_prepared'])->toBeTrue()
        ->and($pj['ficha']['conjuros'][0])->toMatchArray(['cd' => 13, 'ataque' => 5, 'max_preparados' => 4]);
    expect($this->deleteJson("$url/conjuros/{$disponible['id']}")->assertOk()->json('character.spells'))->toHaveCount(1);
});

test('duplica, comparte sin notas y deja de compartir', function () {
    $id = ($this->crear)('Pícaro', [], ['detalles' => ['historia' => 'Huérfano', 'notas' => 'secreto']])->assertCreated()->json('id');
    $copia = $this->postJson("/api/characters/$id/duplicar")->assertCreated()->json('character');
    expect($copia)->toMatchArray(['name' => 'Pj (copia)', 'compartido' => null])->and($copia['id'])->not->toBe($id);

    $token = $this->postJson("/api/characters/$id/compartir")->assertOk()->json('token');
    $this->app['auth']->forgetGuards();
    $publica = $this->getJson("/api/compartidos/$token")->assertOk()->json('character');
    expect($publica['detalles'])->toBe(['historia' => 'Huérfano'])->and($publica)->not->toHaveKey('compartido');

    Sanctum::actingAs($this->yo);
    $this->deleteJson("/api/characters/$id/compartir")->assertOk();
    $this->getJson("/api/compartidos/$token")->assertNotFound();
});

test('nadie toca la ficha de otro', function () {
    $id = ($this->crear)('Pícaro')->json('id');
    Sanctum::actingAs(User::create(['username' => 'otro', 'email' => 'otro@example.com', 'role_id' => 2]));

    $this->getJson("/api/characters/$id")->assertForbidden();
    $this->putJson("/api/characters/$id", ['name' => 'X'])->assertForbidden();
    $this->deleteJson("/api/characters/$id")->assertForbidden();
    foreach (['descanso' => ['tipo' => 'largo'], 'espacios' => ['nivel' => 1, 'cambio' => 1], 'duplicar' => [], 'compartir' => []] as $ruta => $datos) {
        $this->postJson("/api/characters/$id/$ruta", $datos)->assertForbidden();
    }
});

test('un personaje antiguo no suma dos veces los bonos de raza', function () {
    $id = ($this->crear)('Guerrero', ['CON' => 14], ['suma_origen' => false, 'race_id' => ($this->id)('races', 'Enano'), 'hp_max' => 12, 'hp_current' => 12])->json('id');
    expect(($this->ver)($id)['ficha']['caracteristicas']['CON']['valor'])->toBe(14);

    // Al activarlo entra el +2 y con él los PG de la Constitución
    $pj = $this->putJson("/api/characters/$id", ['suma_origen' => true])->assertOk()->json('character');
    expect($pj['ficha']['caracteristicas']['CON']['valor'])->toBe(16)->and($pj['ficha']['hp_max'])->toBe(13);
});

test('el contenido propio cambia la ficha', function () {
    $this->postJson('/api/Compedium/manuals', ['manual_code' => 'MIO', 'name' => 'Mío', 'description' => 'x', 'system' => 'DnD 5e', 'manual_type' => 'Hombrew', 'user_id' => $this->yo->id])->assertCreated();
    $base = ['description' => 'x', 'manual_code' => 'MIO'];
    $crea = function (string $seccion, array $datos) use ($base) {
        $this->postJson("/api/Compedium/$seccion", [...$base, ...$datos])->assertCreated();

        return DB::table($seccion)->where(['manual_code' => 'MIO', 'name' => $datos['name']])->value('id');
    };
    $crea('passives', ['name' => 'Piel de piedra', 'modificadores' => [['tipo' => 'ca', 'valor' => 1]]]);
    $rasgo = DB::table('passives')->where('name', 'Piel de piedra')->value('id');
    $raza = $crea('races', ['name' => 'Golem', 'rasgos' => [['id' => $rasgo]], 'modificadores' => [['tipo' => 'caracteristica', 'objetivo' => 'STR', 'valor' => 3]]]);
    $clase = $crea('clases', [
        'name' => 'Runista', 'hit_die' => 8, 'spellcaster' => true, 'spellcasting_ability' => 'INT',
        'progresion' => ['caster' => 'half', 'spell_mode' => 'known', 'subclass_level' => 1, 'cantrips' => ['1' => 2]],
        'modificadores' => [['tipo' => 'recurso', 'objetivo' => 'Runas', 'escala' => ['1' => 2, '5' => 3], 'recupera' => 'corto']],
    ]);
    $conjuro = $crea('spells', ['name' => 'Runa', 'level' => 0, 'school' => 'Evocación', 'casting_time' => '1 acción', 'duration' => 'x', 'range' => 'x', 'components' => 'V', 'clases' => [$clase]]);

    $this->getJson("/api/creacion/clase?clase_id=$clase")->assertOk()->assertJsonPath('hechizos.trucos', 2)->assertJsonPath('hechizos.opciones.0.id', $conjuro);
    $f = $this->postJson('/api/creacion/ficha', ['clase_id' => $clase, 'race_id' => $raza, 'stats' => ($this->stats)([])])->assertOk()->json('ficha');
    expect($f['ca']['total'])->toBe(11)->and($f['caracteristicas']['STR']['valor'])->toBe(13)->and($f['recursos'][0]['total'])->toBe(2);

    // Lo que el editor no manda se conserva, y lo incorrecto se rechaza
    $this->putJson("/api/Compedium/clases/$clase", ['progresion' => ['subclass_level' => 3]])->assertOk();
    expect(json_decode(DB::table('clases')->where('id', $clase)->value('progression'), true))->toMatchArray(['caster' => 'half', 'subclass_level' => 3]);
    $this->putJson("/api/Compedium/races/$raza", ['modificadores' => [['tipo' => 'inventado']]])->assertUnprocessable();
});
