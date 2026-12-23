<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Background;
use App\Models\Character;
use App\Models\Clase;
use App\Models\Item;
use App\Models\Manual;
use App\Models\Race;
use App\Models\Stat;
use App\Services\SubidaDeNivel;
use App\Support\Dnd5e;
use App\Support\Modificadores;
use Illuminate\Http\Request;

/**
 * ? Lo que necesita el asistente de creación: cada opción con su descripción, sus modificadores y sus rasgos.
 */
class CreacionController extends Controller
{
    public function index(Request $request)
    {
        $codigos = Manual::usablesPor($request->user())->pluck('name', 'manual_code');
        $de = fn (string $modelo, array $relaciones = []) => $modelo::with($relaciones)
            ->whereIn('manual_code', $codigos->keys())->orderBy('name')->get();
        $datos = fn ($e) => $e->only('id', 'name', 'description', 'manual_code', 'modificadores');
        $rasgos = fn ($e) => $e->passives->where(fn ($p) => ($p->pivot->level_required ?? 1) <= 1)
            ->map->only('id', 'name', 'description', 'modificadores')->values();

        // Solo las seis de siempre, aunque otro manual tenga alguna con el mismo nombre
        $stats = Stat::orderBy('id')->get()->groupBy(fn (Stat $s) => Dnd5e::siglas($s->name))->map->first();

        return response()->json([
            'manuales' => $codigos->map(fn ($nombre, $codigo) => ['manual_code' => $codigo, 'name' => $nombre])->values(),
            'caracteristicas' => collect(Modificadores::CARACTERISTICAS)
                ->map(fn ($nombre, $siglas) => ['id' => $stats[$siglas]?->id, 'siglas' => $siglas, 'nombre' => $nombre])
                ->filter(fn ($c) => $c['id'])->values(),
            'habilidades' => collect(Modificadores::HABILIDADES)
                ->map(fn ($h, $id) => ['id' => $id, 'nombre' => $h[0], 'caracteristica' => $h[1]])->values(),
            'razas' => $de(Race::class, ['passives', 'subraces.passives'])->map(fn (Race $r) => [
                ...$datos($r),
                'rasgos'   => $rasgos($r),
                'subrazas' => $r->subraces->whereIn('manual_code', $codigos->keys())
                    ->map(fn ($s) => [...$datos($s), 'rasgos' => $rasgos($s)])->values(),
            ]),
            'clases' => $de(Clase::class, ['passives', 'subclass.passives'])->map(fn (Clase $c) => [
                ...$datos($c),
                'hit_die'        => $c->hit_die,
                'subclass_level' => $c->reglas()['subclass_level'],
                'lanzador'       => (bool) $c->tipoLanzador(null),
                'equipo'         => $c->reglas()['equipo'],
                'oro'            => $c->reglas()['oro'],
                'rasgos'         => $rasgos($c),
                'subclases'      => $c->subclass->whereIn('manual_code', $codigos->keys())
                    ->map(fn ($s) => [...$datos($s), 'rasgos' => $rasgos($s)])->values(),
            ]),
            'trasfondos' => $de(Background::class, ['proeficiencies'])->map(fn (Background $b) => [
                ...$datos($b),
                'datos'         => $b->datos,
                'modificadores' => [
                    ...($b->modificadores ?? []),
                    ...$b->proeficiencies->map(fn ($p) => Modificadores::deCompetencia($p->name)),
                ],
            ]),
            'objetos' => $de(Item::class)->map->only('id', 'name', 'type', 'rarity', 'weight', 'value', 'manual_code', 'datos'),
        ]);
    }

    // Conjuros que se eligen en el nivel 1 con esta clase
    public function clase(Request $request)
    {
        $datos = $request->validate(['clase_id' => 'required|integer', 'subclass_id' => 'nullable|integer']);
        $opciones = (new SubidaDeNivel(new Character(['level' => 1]), $request->user()))
            ->opciones((int) $datos['clase_id'], isset($datos['subclass_id']) ? (int) $datos['subclass_id'] : null);

        return response()->json(['hechizos' => $opciones['hechizos']]);
    }
}
