<?php

use App\Models\Character;
use App\Models\Clase;
use App\Models\Feat;
use App\Models\Manual;
use App\Models\Passive;
use App\Models\Spell;
use App\Models\Subclass;
use App\Models\User;
use App\Support\Dnd5e;
use Database\Seeders\ProgresionSeeder;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->seed();
    $this->yo = User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 2]);
    Sanctum::actingAs($this->yo);

    $this->clase = fn (string $nombre) => Clase::where('name', $nombre)->first();
    $this->subclase = fn (string $nombre) => Subclass::where('name', $nombre)->first();

    // Personaje con las características dadas (el resto, 10)
    $this->crear = function (string $clase, int $nivel = 1, array $stats = [], ?string $subclase = null, array $extra = []) {
        $id = $this->postJson('/api/characters', [
            'name' => 'Pj', 'alignment' => 'Neutral', 'user_id' => $this->yo->id, 'level' => $nivel,
            'hp_max' => 10, 'hp_current' => 7, 'clase_id' => ($this->clase)($clase)->id,
            'subclass_id' => $subclase ? ($this->subclase)($subclase)->id : null,
            'stats' => DB::table('stats')->get()->map(fn ($s) => ['id' => $s->id, 'value' => $stats[Dnd5e::siglas($s->name)] ?? 10])->all(),
            ...$extra,
        ])->assertCreated()->json('id');

        return Character::find($id);
    };
    $this->subir = fn (Character $pj, string $clase, array $extra = []) => $this->postJson("/api/characters/{$pj->id}/level-up", [
        'nivel' => $pj->fresh()->level + 1, 'clase_id' => ($this->clase)($clase)->id, 'hp_metodo' => 'media', ...$extra,
    ]);
    $this->stat = fn (string $siglas) => DB::table('stats')->get()->first(fn ($s) => Dnd5e::siglas($s->name) === $siglas)->id;
    $this->hechizo = fn (string $nombre) => Spell::where('name', $nombre)->value('id');
});

test('sube nivel, puntos de golpe y rasgos', function () {
    $pj = ($this->crear)('Fighter', 1, ['CON' => 14]);

    $r = ($this->subir)($pj, 'Fighter')->assertOk();
    // Media de d10 (6) + 2 de Constitución
    expect($r->json('character'))->toMatchArray(['level' => 2, 'hp_max' => 18, 'hp_current' => 15, 'proficiency_bonus' => 2])
        ->and($r->json('character.clases.0.level'))->toBe(2)
        ->and($r->json('character.passives.*.name'))->toContain('Action Surge')->not->toContain('Extra Attack');

    ($this->subir)($pj, 'Fighter', ['subclass_id' => ($this->subclase)('Champion')->id, 'hp_metodo' => 'dado', 'hp_tirada' => 10])->assertOk();
    expect($pj->fresh()->hp_max)->toBe(30);
});

test('la tirada no puede pasar del dado de golpe y siempre se gana al menos 1', function () {
    $pj = ($this->crear)('Wizard', 1, ['CON' => 4]);
    $evocacion = ['subclass_id' => ($this->subclase)('School of Evocation')->id, 'hp_metodo' => 'dado'];

    ($this->subir)($pj, 'Wizard', [...$evocacion, 'hp_tirada' => 7])->assertJsonValidationErrors('hp_tirada');
    ($this->subir)($pj, 'Wizard', [...$evocacion, 'hp_tirada' => 1])->assertOk();
    expect($pj->fresh()->hp_max)->toBe(11);
});

test('la subclase se elige en su nivel, es obligatoria y da sus rasgos de ese nivel', function () {
    $pj = ($this->crear)('Fighter', 1);
    $champion = ($this->subclase)('Champion')->id;

    ($this->subir)($pj, 'Fighter', ['subclass_id' => $champion])->assertJsonValidationErrors('subclass_id');
    ($this->subir)($pj, 'Fighter')->assertOk();

    $opciones = $this->getJson("/api/characters/{$pj->id}/level-up")->assertOk();
    expect($opciones->json('subclase.opciones.*.name'))->toBe(['Battle Master', 'Champion']);

    ($this->subir)($pj, 'Fighter')->assertJsonValidationErrors('subclass_id');
    ($this->subir)($pj, 'Fighter', ['subclass_id' => ($this->subclase)('Life Domain')->id])->assertJsonValidationErrors('subclass_id');
    expect($pj->fresh()->level)->toBe(2);

    $r = ($this->subir)($pj, 'Fighter', ['subclass_id' => $champion])->assertOk();
    expect($r->json('character.subclass_name'))->toBe('Champion')
        ->and($r->json('character.passives.*.name'))->toContain('Improved Critical')->not->toContain('Survivor');
});

test('si la clase no tiene subclases se puede subir igual', function () {
    ($this->subir)(($this->crear)('Ranger', 2), 'Ranger')->assertOk();
});

test('mejora de característica: 2 puntos, máximo 20, y la Constitución cuenta para todos los niveles', function () {
    $pj = ($this->crear)('Fighter', 3, ['CON' => 15, 'STR' => 19], 'Champion');
    $con = ($this->stat)('CON');
    $str = ($this->stat)('STR');
    $mejora = fn (array $puntos) => ['mejora' => ['caracteristicas' => array_map(fn ($id, $p) => ['id' => $id, 'puntos' => $p], array_keys($puntos), $puntos)]];

    ($this->subir)($pj, 'Fighter')->assertJsonValidationErrors('mejora');
    ($this->subir)($pj, 'Fighter', $mejora([$con => 1]))->assertJsonValidationErrors('mejora');
    ($this->subir)($pj, 'Fighter', $mejora([$str => 2]))->assertJsonValidationErrors('mejora');
    ($this->subir)($pj, 'Fighter', $mejora([$con => 1, $str => 1]))->assertOk();

    // 6 + 3 de este nivel, y 1 más por cada uno de los 3 anteriores
    expect($pj->fresh()->hp_max)->toBe(22)
        ->and($pj->stats()->find($con)->pivot->value)->toBe(16)
        ->and($pj->stats()->find($str)->pivot->value)->toBe(20);
});

test('se puede elegir una dote, pero no repetirla ni sumarla a la mejora', function () {
    $pj = ($this->crear)('Fighter', 3, [], 'Champion');
    $dote = Feat::first()->id;

    ($this->subir)($pj, 'Fighter', ['mejora' => ['feat_id' => $dote, 'caracteristicas' => [['id' => 1, 'puntos' => 2]]]])->assertJsonValidationErrors('mejora');
    ($this->subir)($pj, 'Fighter', ['mejora' => ['feat_id' => $dote]])->assertOk();
    ($this->subir)($pj, 'Fighter')->assertOk();
    ($this->subir)($pj, 'Fighter', ['mejora' => ['feat_id' => $dote]])->assertJsonValidationErrors('mejora.feat_id');
    expect($pj->feats()->count())->toBe(1);
});

test('el mago aprende conjuros de su lista y de un nivel que pueda lanzar', function () {
    $pj = ($this->crear)('Wizard', 1);
    $base = ['subclass_id' => ($this->subclase)('School of Illusion')->id];

    ($this->subir)($pj, 'Wizard', [...$base, 'hechizos' => [($this->hechizo)('Invisibility')]])->assertJsonValidationErrors('hechizos');
    ($this->subir)($pj, 'Wizard', [...$base, 'hechizos' => [($this->hechizo)('Cure Wounds')]])->assertJsonValidationErrors('hechizos');

    $r = ($this->subir)($pj, 'Wizard', [...$base, 'hechizos' => [($this->hechizo)('Magic Missile'), ($this->hechizo)('Mage Hand')]])->assertOk();
    expect($r->json('character.spells.*.name'))->toEqualCanonicalizing(['Magic Missile', 'Mage Hand'])
        ->and($r->json('character.spell_slots'))->toBe([['spell_level' => 1, 'total' => 3, 'used' => 0]]);

    ($this->subir)($pj, 'Wizard')->assertOk()->assertJsonPath('character.spell_slots.1.total', 2);
});

test('respeta el máximo de conjuros conocidos y permite cambiar uno', function () {
    $nuevos = collect(range(1, 4))->map(function ($i) {
        $s = Spell::forceCreate(['name' => "S$i", 'description' => 'x', 'level' => 1, 'school' => 'x', 'casting_time' => 'x', 'duration' => 'x', 'range' => 'x', 'components' => 'x', 'manual_code' => 'PHB_5E']);
        ($this->clase)('Ranger')->spells()->attach($s);

        return $s->id;
    });
    $pj = ($this->crear)('Ranger', 1);

    ($this->subir)($pj, 'Ranger', ['hechizos' => $nuevos->take(3)->all()])->assertJsonValidationErrors('hechizos');
    ($this->subir)($pj, 'Ranger', ['hechizos' => $nuevos->take(2)->all()])->assertOk();

    // A nivel 3 conoce 3: aprende uno y cambia otro
    ($this->subir)($pj, 'Ranger', ['hechizo_olvidado' => $nuevos[0]])->assertJsonValidationErrors('hechizo_olvidado');
    ($this->subir)($pj, 'Ranger', ['hechizos' => $nuevos->slice(2)->values()->all(), 'hechizo_olvidado' => $nuevos[0]])->assertOk();
    expect($pj->spells()->pluck('spells.id')->sort()->values()->all())->toBe($nuevos->slice(1)->values()->all());
});

test('Arcane Trickster lanza conjuros de mago', function () {
    $pj = ($this->crear)('Rogue', 2);
    $sub = ($this->subclase)('Arcane Trickster')->id;

    $this->getJson("/api/characters/{$pj->id}/level-up")->assertOk()->assertJsonPath('hechizos', null)
        ->assertJsonPath('escalas.0', ['nombre' => 'Sneak Attack', 'antes' => '1d6', 'despues' => '2d6']);
    $this->getJson("/api/characters/{$pj->id}/level-up?subclass_id=$sub")->assertOk()
        ->assertJsonPath('hechizos.trucos', 3)->assertJsonPath('hechizos.conjuros', 3)
        ->assertJsonPath('hechizos.opciones.*.name', ['Mage Hand', 'Magic Missile'])
        ->assertJsonPath('espacios.despues', ['1' => 2]);
});

test('multiclase: exige los requisitos de las dos clases y suma los espacios', function () {
    $sinFuerza = ($this->crear)('Cleric', 4, ['WIS' => 13, 'INT' => 12], 'Life Domain');
    ($this->subir)($sinFuerza, 'Wizard')->assertJsonValidationErrors('clase_id');

    $pj = ($this->crear)('Cleric', 4, ['WIS' => 13, 'DEX' => 13, 'INT' => 13], 'Life Domain');
    $r = ($this->subir)($pj, 'Wizard')->assertOk();
    expect($r->json('character'))->toMatchArray(['level' => 5, 'proficiency_bonus' => 3, 'hp_max' => 14])
        ->and($r->json('character.clases.*.level'))->toBe([4, 1])
        ->and(array_column($r->json('character.spell_slots'), 'total'))->toBe([4, 3, 2]);

    // El explorador de nivel 1 no lanza; con nivel 2 suma 1
    ($this->subir)($pj, 'Ranger')->assertOk()->assertJsonCount(3, 'character.spell_slots');
    ($this->subir)($pj, 'Ranger')->assertOk()->assertJsonPath('character.spell_slots.2.total', 3);
});

test('no deja usar clases, subclases ni dotes de manuales ajenos desactivados', function () {
    Manual::create(['manual_code' => 'OFF', 'name' => 'Off', 'description' => 'x', 'user_id' => 1, 'is_active' => false]);
    $clase = Clase::create(['name' => 'Oculta', 'description' => 'x', 'hit_die' => 8, 'spellcaster' => false, 'manual_code' => 'OFF']);
    $sub = Subclass::create(['name' => 'Oculta', 'description' => 'x', 'clase_id' => ($this->clase)('Fighter')->id, 'manual_code' => 'OFF']);
    $dote = Feat::create(['name' => 'Oculta', 'description' => 'x', 'manual_code' => 'OFF']);

    $pj = ($this->crear)('Fighter', 2);
    ($this->subir)($pj, 'Oculta')->assertJsonValidationErrors('clase_id');
    ($this->subir)($pj, 'Fighter', ['subclass_id' => $sub->id])->assertJsonValidationErrors('subclass_id');
    ($this->subir)($pj, 'Fighter', ['subclass_id' => ($this->subclase)('Champion')->id])->assertOk();
    ($this->subir)($pj, 'Fighter', ['mejora' => ['feat_id' => $dote->id]])->assertJsonValidationErrors('mejora.feat_id');

    // Con una clase que ya tenía se puede seguir aunque desactiven su manual
    DB::table('character_clase')->where('character_id', $pj->id)->update(['clase_id' => $clase->id, 'subclass_id' => null, 'level' => 1]);
    $pj->update(['level' => 1]);
    ($this->subir)($pj, 'Oculta')->assertOk();
});

test('una subclase de otro manual apunta ese manual en el personaje', function () {
    $sub = Subclass::create(['name' => 'De Xanathar', 'description' => 'x', 'clase_id' => ($this->clase)('Fighter')->id, 'manual_code' => 'XGE_5E']);
    $rasgo = Passive::create(['name' => 'Tardío', 'description' => 'x', 'manual_code' => 'XGE_5E']);
    $sub->passives()->attach($rasgo, ['level_required' => 7]);

    $r = ($this->subir)(($this->crear)('Fighter', 2), 'Fighter', ['subclass_id' => $sub->id])->assertOk();
    expect($r->json('character.manuals.*.manual_code'))->toEqualCanonicalizing(['PHB_5E', 'XGE_5E'])
        ->and($r->json('character.passives.*.name'))->not->toContain('Tardío');
});

test('solo el dueño, un nivel cada vez y como máximo 20', function () {
    $pj = ($this->crear)('Fighter', 1);
    ($this->subir)($pj, 'Fighter', ['nivel' => 2])->assertOk();
    ($this->subir)($pj, 'Fighter', ['nivel' => 2])->assertConflict();
    expect($pj->fresh()->level)->toBe(2);

    $pj20 = ($this->crear)('Fighter', 20);
    ($this->subir)($pj20, 'Fighter')->assertJsonValidationErrors('nivel');

    Sanctum::actingAs(User::find(3));
    ($this->subir)($pj, 'Fighter')->assertForbidden();
    $this->getJson("/api/characters/{$pj->id}/level-up")->assertForbidden();
});

test('avisa de la experiencia que falta', function () {
    $pj = ($this->crear)('Fighter', 1, extra: ['experience' => 299]);
    $this->getJson("/api/characters/{$pj->id}/level-up")
        ->assertJsonPath('experiencia', ['actual' => 299, 'necesaria' => 300, 'suficiente' => false]);
});

test('todas las clases llegan de 1 a 20 eligiendo lo que se ofrece', function (string $nombre) {
    $pj = ($this->crear)($nombre, 1, ['CON' => 14]);

    foreach (range(2, 20) as $nivel) {
        $o = $this->getJson("/api/characters/{$pj->id}/level-up")->assertOk()->json();
        $extra = ['subclass_id' => $o['subclase']['opciones'][0]['id'] ?? null];
        if ($o['mejora']['elegir']) {
            $stat = collect($o['mejora']['caracteristicas'])->first(fn ($s) => $s['value'] <= 18);
            $extra['mejora'] = ['caracteristicas' => [['id' => $stat['id'], 'puntos' => 2]]];
        }
        ($this->subir)($pj, $nombre, $extra)->assertOk()->assertJsonPath('character.level', $nivel)
            ->assertJsonPath('character.proficiency_bonus', 2 + intdiv($nivel - 1, 4));
    }
})->with(['Fighter', 'Wizard', 'Rogue', 'Cleric', 'Ranger', 'Brujillo']);

test('los personajes de los datos de prueba pueden subir', function () {
    Sanctum::actingAs(User::find(1));
    foreach (Character::all() as $pj) {
        $o = $this->getJson("/api/characters/{$pj->id}/level-up")->assertOk()->json();
        expect($o['nivel_nuevo'])->toBeGreaterThan($pj->level);
    }
});

test('cargar la progresión otra vez no duplica rasgos', function () {
    $cuenta = fn () => [Passive::count(), DB::table('clase_passive')->count(), DB::table('subclass_passive')->count()];
    $antes = $cuenta();
    (new ProgresionSeeder)->run();
    expect($cuenta())->toBe($antes);
});
