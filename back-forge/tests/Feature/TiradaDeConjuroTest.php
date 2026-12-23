<?php

use App\Models\User;
use App\Support\Dnd5e;
use App\Support\TiradaDeConjuro;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->seed();
    $this->yo = User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 2]);
    Sanctum::actingAs($this->yo);

    $this->id = fn (string $tabla, string $nombre) => DB::table($tabla)->where(['name' => $nombre, 'manual_code' => 'SRD_5E'])->value('id')
        ?? throw new Exception("No existe $nombre en $tabla");
    // Personaje de una clase con unos conjuros, puesto a mano en un nivel
    $this->pj = function (string $clase, int $nivel, array $stats, array $conjuros) {
        $id = $this->postJson('/api/characters', [
            'name' => 'Pj', 'clase_id' => ($this->id)('clases', $clase), 'suma_origen' => true,
            'stats' => DB::table('stats')->where('manual_code', 'PHB_5E')->get()
                ->map(fn ($s) => ['id' => $s->id, 'value' => $stats[Dnd5e::siglas($s->name)] ?? 10])->all(),
        ])->assertCreated()->json('id');
        DB::table('characters')->where('id', $id)->update(['level' => $nivel]);
        DB::table('character_clase')->where('character_id', $id)->update(['level' => $nivel]);
        foreach ($conjuros as $c) {
            $this->postJson("/api/characters/$id/conjuros", ['spell_id' => ($this->id)('spells', $c)])->assertOk();
        }

        return $id;
    };
    $this->hechizo = fn (int $id, string $nombre) => collect($this->getJson("/api/characters/$id")->assertOk()->json('character.ficha.hechizos'))
        ->firstWhere('id', ($this->id)('spells', $nombre));
});

test('los datos de tirada del SRD son válidos', function () {
    $conDatos = DB::table('spells')->whereNotNull('datos')->get();
    foreach ($conDatos as $s) {
        expect(Validator::make(['datos' => json_decode($s->datos, true)], TiradaDeConjuro::REGLAS)->errors()->all())->toBe([], $s->name);
    }
    expect($conDatos->where('manual_code', 'SRD_5E')->count())->toBe(137);
});

test('un truco de ataque usa el bono de la ficha y crece con el nivel del personaje', function () {
    $id = ($this->pj)('Mago', 1, ['INT' => 16], ['Descarga de fuego']);
    expect(($this->hechizo)($id, 'Descarga de fuego'))->toMatchArray([
        'ataque' => 'distancia', 'bono' => 5, 'cd' => null, 'caracteristica' => 'INT', 'tipo_dano' => 'fuego',
        'opciones' => [['nivel' => 0, 'rayos' => 1, 'dano' => '1d10', 'dano2' => null, 'cura' => null]],
    ]);

    $id = ($this->pj)('Mago', 11, ['INT' => 16], ['Descarga de fuego']);
    expect(($this->hechizo)($id, 'Descarga de fuego'))->toMatchArray(['bono' => 7])
        ->and(($this->hechizo)($id, 'Descarga de fuego')['opciones'][0]['dano'])->toBe('3d10');
});

test('con espacios mayores hace más daño o lanza más rayos', function () {
    $id = ($this->pj)('Mago', 9, ['INT' => 18], ['Bola de fuego', 'Rayo abrasador', 'Cadena de relámpagos', 'Desintegrar']);

    $bola = ($this->hechizo)($id, 'Bola de fuego');
    expect($bola)->toMatchArray(['ataque' => null, 'bono' => null, 'salvacion' => 'Destreza', 'cd' => 16, 'mitad' => true])
        ->and(array_column($bola['opciones'], 'dano', 'nivel'))->toBe([3 => '8d6', 4 => '9d6', 5 => '10d6'])
        ->and(array_column(($this->hechizo)($id, 'Rayo abrasador')['opciones'], 'rayos', 'nivel'))->toBe([2 => 3, 3 => 4, 4 => 5, 5 => 6])
        // Aún no tiene espacios de nivel 6: se enseña con el suyo
        ->and(array_column(($this->hechizo)($id, 'Desintegrar')['opciones'], 'dano', 'nivel'))->toBe([6 => '10d6+40'])
        ->and(($this->hechizo)($id, 'Cadena de relámpagos')['opciones'])->toHaveCount(1);
});

test('la curación y el arma espiritual suman la característica', function () {
    $id = ($this->pj)('Clérigo', 7, ['WIS' => 16], ['Curar heridas', 'Arma espiritual', 'Golpe flamígero']);
    $dados = fn (string $nombre, string $clave) => array_column(($this->hechizo)($id, $nombre)['opciones'], $clave, 'nivel');

    expect($dados('Curar heridas', 'cura'))->toBe([1 => '1d8+3', 2 => '2d8+3', 3 => '3d8+3', 4 => '4d8+3'])
        ->and($dados('Arma espiritual', 'dano'))->toBe([2 => '1d8+3', 3 => '1d8+3', 4 => '2d8+3'])
        ->and(($this->hechizo)($id, 'Golpe flamígero')['opciones'][0])->toMatchArray(['dano' => '4d6', 'dano2' => '4d6']);

    // Con la característica por debajo de 10 resta
    $torpe = ($this->pj)('Clérigo', 1, ['WIS' => 8], ['Curar heridas']);
    expect(($this->hechizo)($torpe, 'Curar heridas')['opciones'][0]['cura'])->toBe('1d8-1');
});

test('el brujo lanza siempre con el nivel de sus espacios de pacto', function () {
    $id = ($this->pj)('Brujo', 5, ['CHA' => 16], ['Descarga sobrenatural', 'Reprensión infernal']);

    expect(($this->hechizo)($id, 'Descarga sobrenatural')['opciones'][0])->toMatchArray(['rayos' => 2, 'dano' => '1d10'])
        ->and(array_column(($this->hechizo)($id, 'Reprensión infernal')['opciones'], 'dano', 'nivel'))->toBe([3 => '4d10']);
});

test('cada conjuro usa la clase que lo tiene en su lista', function () {
    $id = ($this->pj)('Mago', 1, ['INT' => 18, 'WIS' => 14], ['Descarga de fuego', 'Llama sagrada', 'Infligir heridas']);
    DB::table('character_clase')->insert(['character_id' => $id, 'clase_id' => ($this->id)('clases', 'Clérigo'), 'level' => 1]);
    DB::table('characters')->where('id', $id)->update(['level' => 2]);

    expect(($this->hechizo)($id, 'Descarga de fuego'))->toMatchArray(['clase' => 'Mago', 'bono' => 6])
        ->and(($this->hechizo)($id, 'Infligir heridas'))->toMatchArray(['clase' => 'Clérigo', 'bono' => 4])
        ->and(($this->hechizo)($id, 'Llama sagrada')['cd'])->toBe(12);
});

test('quien no lanza conjuros usa su mejor característica mental', function () {
    $id = ($this->pj)('Bárbaro', 1, ['CHA' => 14], ['Descarga de fuego']);

    expect(($this->hechizo)($id, 'Descarga de fuego'))->toMatchArray(['clase' => null, 'caracteristica' => 'CHA', 'bono' => 4]);
});

test('el editor guarda la tirada de un conjuro propio y rechaza la que no se entiende', function () {
    $this->postJson('/api/Compedium/manuals', ['manual_code' => 'MIO', 'name' => 'Mío', 'description' => 'x', 'system' => 'DnD 5e', 'manual_type' => 'Hombrew', 'user_id' => $this->yo->id])->assertCreated();
    $base = ['name' => 'Chispa', 'description' => 'x', 'manual_code' => 'MIO', 'level' => 1, 'school' => 'Evocación', 'casting_time' => '1 acción', 'duration' => 'x', 'range' => 'x', 'components' => 'V'];
    $datos = ['ataque' => 'distancia', 'dano' => '2d6+3', 'tipo_dano' => 'relámpago', 'por_nivel' => '1d6'];
    $conjuro = $this->postJson('/api/Compedium/spells', [...$base, 'datos' => $datos])->assertCreated()->json('spell.id');

    expect(collect($this->getJson('/api/Compedium/manuals/full/MIO')->json('spells'))->firstWhere('id', $conjuro)['datos'] ?? null)->toBe($datos);
    foreach ([['ataque' => 'magico'], ['dano' => 'mucho'], ['dano' => '2d6-3'], ['salvacion' => 'FUE'], ['cada' => 0]] as $mal) {
        $this->putJson("/api/Compedium/spells/$conjuro", ['datos' => $mal])->assertUnprocessable();
    }
    // Sin datos vuelve a ser solo texto
    $this->putJson("/api/Compedium/spells/$conjuro", ['datos' => null])->assertOk()->assertJsonPath('spell.datos', null);
});

test('la migración rellena las tiradas si las reglas básicas ya estaban sembradas', function () {
    $migracion = require database_path('migrations/2026_4_01_000038_add_datos_to_spells_table.php');
    $migracion->down();
    $migracion->up();

    expect(DB::table('spells')->where('manual_code', 'SRD_5E')->whereNotNull('datos')->count())->toBe(137);
});
