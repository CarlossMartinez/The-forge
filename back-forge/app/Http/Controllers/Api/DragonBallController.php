<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Background;
use App\Models\Clase;
use App\Models\Feat;
use App\Models\Item;
use App\Models\Manual;
use App\Models\Race;
use App\Models\Spell;
use App\Support\ManualDragonBall;
use Illuminate\Http\Request;

/**
 * ? El manual de Dragon Ball entero, para consultarlo por partes: ver the-forge/src/dragonball/apartados.js.
 */
class DragonBallController extends Controller
{
    public function index(Request $request, ManualDragonBall $manual)
    {
        abort_unless(
            Manual::usablesPor($request->user())->whereKey(ManualDragonBall::CODIGO)->exists(),
            404, 'El manual de Dragon Ball no está instalado o no está activo.'
        );
        $de = fn (string $modelo, array $relaciones = []) => $modelo::with($relaciones)->where('manual_code', ManualDragonBall::CODIGO)->orderBy('name')->get()->toBase();
        $base = fn ($e) => $e->only('id', 'name', 'description');
        $rasgos = fn ($e) => $e->passives->map(fn ($p) => ['name' => $p->name, 'description' => $p->description, 'nivel' => $p->pivot->level_required ?? 1])
            ->sortBy('nivel')->values();
        $dentro = fn ($lista) => $lista->where('manual_code', ManualDragonBall::CODIGO)->sortBy('name')->map(fn ($e) => [...$base($e), 'rasgos' => $rasgos($e)])->values();
        $propios = $manual->datos('propios');

        return response()->json([
            'razas'  => $de(Race::class, ['passives', 'subraces.passives'])->map(fn (Race $r) => [
                ...$base($r), 'datos' => $r->datos, 'rasgos' => $rasgos($r), 'subrazas' => $dentro($r->subraces),
            ]),
            'clases' => $de(Clase::class, ['passives', 'subclass.passives'])->map(fn (Clase $c) => [
                ...$base($c), 'hit_die' => $c->hit_die, 'rasgos' => $rasgos($c), 'subclases' => $dentro($c->subclass),
            ]),
            'trasfondos' => $de(Background::class)->map(fn (Background $t) => [...$base($t), 'datos' => $t->datos, 'rasgos' => $t->rasgos()]),
            'dotes'      => $de(Feat::class)->map($base),
            'conjuros'   => $manual->conjuros()->map(fn (Spell $s) => [
                ...$s->only('id', 'name', 'description', 'level', 'school', 'casting_time', 'range', 'components', 'duration', 'datos'),
                'clases' => $s->classes->pluck('name'),
                'propio' => in_array($s->name, $propios['conjuros'], true),
            ])->values(),
            'objetos' => $de(Item::class)->map(fn (Item $o) => [
                ...$o->only('id', 'name', 'description', 'type', 'rarity', 'value'),
                'propio' => in_array($o->name, $propios['objetos'], true),
            ]),
            'transformaciones' => $manual->transformaciones()->values(),
            'poder'     => $manual->datos('poder'),
            'facciones' => $manual->datos('facciones'),
            'idiomas'   => $manual->datos('idiomas'),
        ]);
    }
}
