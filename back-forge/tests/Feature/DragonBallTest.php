<?php

use App\Models\Character;
use App\Models\User;
use App\Support\ManualDragonBall;
use App\Support\Modificadores;
use Database\Seeders\DbddSeeder;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->seed();
    $this->yo = User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 2]);
    Sanctum::actingAs($this->yo);

    $this->id = fn (string $tabla, string $nombre, string $manual = 'DBDD') => DB::table($tabla)->where(['name' => $nombre, 'manual_code' => $manual])->value('id')
        ?? throw new Exception("No existe $nombre en $tabla");
    $this->crear = fn (string $origen, string $clase = 'Guerrero', array $extra = []) => $this->postJson('/api/characters', [
        'name' => $origen, 'clase_id' => ($this->id)('clases', $clase), 'race_id' => ($this->id)('races', $origen), 'suma_origen' => true,
        'stats' => DB::table('stats')->where('manual_code', 'PHB_5E')->pluck('id')->map(fn ($id) => ['id' => $id, 'value' => 14])->all(), ...$extra,
    ]);
    $this->ver = fn (int $id) => $this->getJson("/api/characters/$id")->assertOk()->json('character');
    $this->poder = fn (int $id, string $accion, array $datos = []) => $this->putJson("/api/characters/$id/poder", ['accion' => $accion, ...$datos]);
    $this->forma = fn (string $nombre) => ManualDragonBall::idDe($nombre);
});

test('el manual de Dragon Ball tiene modificadores correctos y se puede volver a sembrar sin repetir nada', function () {
    foreach (['races', 'subraces', 'backgrounds', 'clases', 'subclasses', 'feats', 'items'] as $tabla) {
        foreach (DB::table($tabla)->where('manual_code', 'DBDD')->get() as $fila) {
            expect(Modificadores::error(json_decode($fila->modificadores ?? '[]', true)))->toBeNull("$tabla: {$fila->name}");
        }
    }
    $cuenta = fn () => collect(['manuals', 'clases', 'races', 'spells', 'items', 'passives', 'clase_passive', 'clase_spell', 'race_passive'])
        ->mapWithKeys(fn ($t) => [$t => DB::table($t)->count()])->all();
    $antes = $cuenta();
    $this->seed(DbddSeeder::class);

    expect($cuenta())->toBe($antes)
        ->and(DB::table('races')->where('manual_code', 'DBDD')->count())->toBe(8)
        ->and(DB::table('spells')->where('manual_code', 'DBDD')->count())->toBe(356);
});

test('cada apartado ofrece solo lo suyo', function () {
    $dnd = $this->getJson('/api/creacion')->assertOk()->json();
    $db = $this->getJson('/api/creacion?apartado=dragonball')->assertOk()->json();

    expect(array_column($dnd['manuales'], 'manual_code'))->toContain('SRD_5E')->not->toContain('DBDD')
        ->and(array_column($dnd['razas'], 'name'))->not->toContain('Saiyan')
        ->and(array_column($db['manuales'], 'manual_code'))->toBe(['DBDD'])
        ->and(array_column($db['razas'], 'name'))->toContain('Saiyan')->not->toContain('Enano')
        ->and(collect($db['razas'])->firstWhere('name', 'Saiyan')['datos'])->toHaveKeys(['equipo', 'oro']);
});

test('lo de un apartado no se puede mezclar con lo del otro', function () {
    ($this->crear)('Saiyan', 'Guerrero', ['race_id' => ($this->id)('races', 'Enano', 'SRD_5E')])->assertStatus(422)->assertJsonPath('errors.race_id.0', fn ($m) => str_contains($m, 'otro apartado'));
    ($this->crear)('Saiyan', 'Guerrero', ['clase_id' => ($this->id)('clases', 'Guerrero', 'SRD_5E')])->assertStatus(422);

    $id = ($this->crear)('Saiyan')->assertCreated()->json('id');
    $this->postJson("/api/characters/$id/objetos", ['item_id' => DB::table('items')->where('manual_code', 'SRD_5E')->value('id')])->assertStatus(422);
    $this->putJson("/api/characters/$id", ['race_id' => ($this->id)('races', 'Enano', 'SRD_5E')])->assertStatus(422);
    $clases = $this->getJson("/api/characters/$id/level-up")->assertOk()->json('clases');
    expect(array_unique(array_column($clases, 'manual_code')))->toBe(['DBDD']);
});

test('un personaje de D&D no tiene nada de Dragon Ball', function () {
    $id = ($this->crear)('Saiyan', 'Guerrero', ['race_id' => ($this->id)('races', 'Enano', 'SRD_5E'), 'clase_id' => ($this->id)('clases', 'Guerrero', 'SRD_5E')])->assertCreated()->json('id');
    $pj = ($this->ver)($id);

    expect($pj['apartado'])->toBe('dnd')->and($pj['poder'])->toBeNull();
    ($this->poder)($id, 'entrena', ['puntos' => 5])->assertStatus(422);
    $clases = $this->getJson("/api/characters/$id/level-up")->json('clases');
    expect(array_column($clases, 'manual_code'))->not->toContain('DBDD');
});

test('un saiyan se transforma, gasta sus puntos y al acabar tira la prueba de estrés', function () {
    $id = ($this->crear)('Saiyan')->assertCreated()->json('id');
    $ssj = ($this->forma)('Super Saiyan');

    ($this->poder)($id, 'transforma', ['id' => $ssj, 'nivel' => 1])->assertStatus(422)->assertJsonPath('errors.poder.0', 'Todavía no dominas esta transformación.');
    ($this->poder)($id, 'aprende', ['id' => $ssj, 'nivel' => 2])->assertOk();
    ($this->poder)($id, 'transforma', ['id' => $ssj, 'nivel' => 2])->assertStatus(422);
    $antes = ($this->poder)($id, 'entrena', ['puntos' => 40])->assertOk()->json('character');
    $pj = ($this->poder)($id, 'transforma', ['id' => $ssj, 'nivel' => 2])->assertOk()->json('character');

    expect($antes['poder']['quedan'] - $pj['poder']['quedan'])->toBe(20)
        ->and($pj['poder']['nivel_de_poder'])->toBe(10 * $pj['hp_current'] * $pj['poder']['maximo'] * 100)
        ->and($pj['ficha']['caracteristicas']['STR']['prueba'])->toBe($pj['ficha']['caracteristicas']['STR']['mod'] + 2)
        ->and($pj['ficha']['habilidades']['atletismo']['bono'])->toBe($antes['ficha']['habilidades']['atletismo']['bono'] + 2);

    $res = ($this->poder)($id, 'termina', ['id' => $ssj])->assertOk()->json();
    expect($res['estres']['cd'])->toBe(18)
        ->and($res['character']['estados']['agotamiento'])->toBe($res['estres']['total'] >= 18 ? 0 : 2)
        ->and($res['character']['poder']['activas'])->toBe([]);

    $pj = $this->postJson("/api/characters/$id/descanso", ['tipo' => 'largo'])->assertOk()->json('character');
    expect($pj['poder']['quedan'])->toBe($pj['poder']['maximo']);
});

test('gran simio da puntos de golpe temporales y no se repite hasta un descanso largo', function () {
    $id = ($this->crear)('Saiyan')->json('id');
    $simio = ($this->forma)('Gran simio');
    $pj = ($this->poder)($id, 'transforma', ['id' => $simio, 'nivel' => 1])->assertOk()->json('character');
    expect($pj['hp_temp'])->toBe($pj['ficha']['hp_max']);
    expect(($this->poder)($id, 'termina', ['id' => $simio])->json('character.hp_temp'))->toBe(0);
    ($this->poder)($id, 'transforma', ['id' => $simio, 'nivel' => 1])->assertStatus(422);
    $this->postJson("/api/characters/$id/descanso", ['tipo' => 'largo'])->assertOk();
    ($this->poder)($id, 'transforma', ['id' => $simio, 'nivel' => 1])->assertOk();
});

test('el nivel de poder se puede fijar a mano y volver a calcular', function () {
    $id = ($this->crear)('Saiyan')->json('id');
    $calculado = ($this->ver)($id)['poder']['nivel_de_poder'];
    expect(($this->poder)($id, 'nivel', ['valor' => 9001])->assertOk()->json('character.poder.nivel_de_poder'))->toBe(9001)
        ->and(($this->poder)($id, 'nivel', ['valor' => null])->assertOk()->json('character.poder.nivel_de_poder'))->toBe($calculado);
});

test('los conjuros que da el poder se ven sin guardarse, y los de Alma se lanzan una vez por descanso', function () {
    $id = ($this->crear)('Terrícola')->json('id');
    $dados = collect(($this->ver)($id)['spells'])->where('dado', true);
    expect($dados->pluck('name'))->toContain('Golpe de fuerza fulgurante')
        ->and(DB::table('character_spell')->where('character_id', $id)->count())->toBe(0);

    $nivel1 = DB::table('spells')->where(['manual_code' => 'DBDD', 'level' => 1])->first();
    $nivel5 = DB::table('spells')->where(['manual_code' => 'DBDD', 'level' => 5])->first();
    ($this->poder)($id, 'alma', ['conjuro' => $nivel5->id])->assertStatus(422);
    $pj = ($this->poder)($id, 'alma', ['conjuro' => $nivel1->id])->assertOk()->json('character');
    expect($pj['poder']['alma'])->toBe([['id' => $nivel1->id, 'name' => $nivel1->name, 'level' => 1]])
        ->and(collect($pj['ficha']['recursos'])->firstWhere('nombre', "Gratis: {$nivel1->name}")['total'])->toBe(1);
});

test('las dotes de un origen solo se ofrecen a ese origen', function () {
    $dotes = function (string $origen, ?string $tipo) {
        $id = ($this->crear)($origen, 'Guerrero', ['subrace_id' => $tipo ? ($this->id)('subraces', $tipo) : null])->assertCreated()->json('id');
        Character::find($id)->clases()->updateExistingPivot(($this->id)('clases', 'Guerrero'), ['level' => 3]);
        Character::whereKey($id)->update(['level' => 3]);

        return array_column($this->getJson("/api/characters/$id/level-up")->assertOk()->json('mejora.dotes'), 'name');
    };
    expect($dotes('Namekiano', 'Clan del Demonio'))->toContain('Alas demoníacas')->not->toContain('Sacerdote de Dende')
        ->and($dotes('Namekiano', 'Clan del Dragón'))->toContain('Sacerdote de Dende')->not->toContain('Alas demoníacas');
});

test('el poder es solo del dueño, y al duplicar o compartir la ficha va con ella', function () {
    $id = ($this->crear)('Majin')->json('id');
    ($this->poder)($id, 'entrena', ['puntos' => 9])->assertOk();
    expect($this->postJson("/api/characters/$id/duplicar")->assertCreated()->json('character.poder.pb'))->toBe(10);
    $token = $this->postJson("/api/characters/$id/compartir")->json('token');
    expect($this->getJson("/api/compartidos/$token")->assertOk()->json('character.poder.pb'))->toBe(10);

    Sanctum::actingAs(User::create(['username' => 'otro', 'email' => 'otro@example.com', 'role_id' => 2]));
    ($this->poder)($id, 'entrena', ['puntos' => 5])->assertForbidden();
});

test('el manual se puede consultar entero, y desaparece si se desactiva', function () {
    $manual = $this->getJson('/api/dragon-ball')->assertOk()->json();
    expect($manual['razas'])->toHaveCount(8)
        ->and($manual['transformaciones'])->toHaveCount(11)
        ->and(collect($manual['conjuros'])->where('propio', true))->not->toBeEmpty()
        ->and($manual['trasfondos'][0]['rasgos'])->not->toBeEmpty();
    DB::table('manuals')->where('manual_code', 'DBDD')->update(['is_active' => false]);
    $this->getJson('/api/dragon-ball')->assertNotFound();
});
