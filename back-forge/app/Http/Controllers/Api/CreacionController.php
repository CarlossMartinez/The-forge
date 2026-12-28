<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Background;
use App\Models\Character;
use App\Models\Clase;
use App\Models\Item;
use App\Models\Manual;
use App\Models\Race;
use App\Models\Subrace;
use App\Models\Stat;
use App\Http\Requests\VistaPreviaRequest;
use App\Services\FichaCalculada;
use App\Services\SubidaDeNivel;
use App\Support\Dnd5e;
use App\Support\Modificadores;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Relations\Pivot;
use Illuminate\Http\Request;

/**
 * ? Lo que necesita el asistente de creación: cada opción con su descripción, sus modificadores y sus rasgos.
 */
class CreacionController extends Controller
{
    public function index(Request $request)
    {
        // Cada apartado tiene sus manuales: con ?apartado=dragonball, los de Dragon Ball
        $codigos = Manual::usablesPor($request->user())->delApartado($request->query('apartado') === 'dragonball')->pluck('name', 'manual_code');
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
                'datos'    => $r->datos,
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
                'datos'         => $b->datos ? array_diff_key($b->datos, ['rasgos' => 0]) : null,
                'rasgos'        => array_map(fn ($r) => [...$r, 'id' => $r['name']], $b->rasgos()),
                'modificadores' => [
                    ...($b->modificadores ?? []),
                    ...$b->proeficiencies->map(fn ($p) => Modificadores::deCompetencia($p->name)),
                ],
            ]),
            'objetos' => $de(Item::class)->map->only('id', 'name', 'type', 'rarity', 'weight', 'value', 'manual_code', 'datos'),
        ]);
    }

    /**
     * ? La ficha de nivel 1 tal como quedaría, sin guardar nada. Así el asistente enseña los números y las
     * ? elecciones que tocan con las mismas cuentas que usará el personaje de verdad.
     */
    public function ficha(VistaPreviaRequest $request)
    {
        $datos = $request->validated();
        $conPivote = fn ($modelo, array $pivote) => $modelo->setRelation('pivot', (new Pivot())->forceFill($pivote));
        $equipo = collect($datos['equipo'] ?? [])->keyBy('id');
        $valores = collect($datos['stats'] ?? [])->pluck('value', 'id');

        $pj = new Character(['level' => 1, 'suma_origen' => true, 'elecciones' => $datos['elecciones'] ?? [], 'hp_max' => 1, 'hp_current' => 1]);
        $clase = Clase::find($datos['clase_id']);
        $pj->setRelations([
            'race'       => Race::find($datos['race_id'] ?? null),
            'subrace'    => Subrace::find($datos['subrace_id'] ?? null),
            'background' => Background::find($datos['background_id'] ?? null),
            'clases'     => new Collection([$conPivote($clase, [
                'id' => 1, 'level' => 1, 'subclass_id' => $datos['subclass_id'] ?? null,
            ])]),
            'stats' => Stat::findMany($valores->keys())->map(fn ($s) => $conPivote($s, ['value' => $valores[$s->id]])),
            'items' => Item::findMany($equipo->keys())->map(fn ($i) => $conPivote($i, [
                'quantity' => $equipo[$i->id]['cantidad'] ?? 1, 'is_equipped' => $equipo[$i->id]['equipado'] ?? false, 'is_attuned' => false,
            ])),
            // De él depende el apartado
            'manual' => $clase->manual,
            ...array_fill_keys(['manuals', 'spells', 'feats', 'proeficiencies', 'spellSlots'], new Collection()),
        ]);
        $pj->setRelation('passives', $pj->rasgosQueLeTocan());
        $pj->ponPGIniciales();

        return response()->json(['ficha' => (new FichaCalculada($pj))->datos()]);
    }

    // Conjuros que se eligen en el nivel 1 con esta clase
    public function clase(Request $request)
    {
        $datos = $request->validate(['clase_id' => 'required|integer', 'subclass_id' => 'nullable|integer']);
        $codigo = Clase::whereKey($datos['clase_id'])->value('manual_code');
        $opciones = (new SubidaDeNivel(new Character(['level' => 1, 'manual_code' => $codigo]), $request->user()))
            ->opciones((int) $datos['clase_id'], isset($datos['subclass_id']) ? (int) $datos['subclass_id'] : null);

        return response()->json(['hechizos' => $opciones['hechizos']]);
    }
}
