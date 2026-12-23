<?php

namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Models\Character;
use App\Models\Clase;
use App\Models\Subclass;
use App\Http\Requests\StoreCharacterRequest;
use App\Http\Requests\UpdateCharacterRequest;
use App\Http\Resources\CharacterResource;
use App\Services\FichaCalculada;
use App\Services\SubidaDeNivel;

class characterController extends Controller
{
    public function index(Request $request)
    {
        $characters = Character::with(Character::FICHA)
            ->where('enabled', true)
            ->when((int) $request->user()->role_id !== 1, fn ($q) => $q->where('user_id', $request->user()->id))
            ->get();

        return response()->json(['characters' => CharacterResource::collection($characters)->toArray($request)], 200);
    }

    public function show(Request $request, $id)
    {
        $character = Character::with(Character::FICHA)->findOrFail($id);
        abort_unless($character->esDe($request->user()), 403, 'Este personaje no es tuyo');

        return response()->json(['character' => new CharacterResource($character)]);
    }

    public function store(StoreCharacterRequest $request)
    {
        // Validar los datos de entrada
        $data = $request->validated();

        // Solo un admin puede crear personajes para otro usuario
        if ((int) $request->user()->role_id !== 1 || empty($data['user_id'])) {
            $data['user_id'] = $request->user()->id;
        }

        // Extraer clase/subclass para insertar en la tabla pivot character_clase
        $claseId = $data['clase_id'] ?? null;
        $pivotSubclassId = $data['subclass_id'] ?? null;
        $stats = $data['stats'] ?? null;
        $equipo = $data['equipo'] ?? [];
        $conjuros = $data['conjuros'] ?? [];

        // Manuales elegidos. El principal es el que se indique, si no el primero, y si no el de la clase
        $manuales = $data['manual_codes'] ?? [];
        $data['manual_code'] ??= $manuales[0] ?? Clase::find($claseId)->manual_code;
        $manuales = [$data['manual_code'], ...$manuales];

        // el unset es para evitar que inserte datos que no son de characters sino de sus pivotes
        unset($data['clase_id'], $data['subclass_id'], $data['stats'], $data['equipo'], $data['conjuros'], $data['manual_codes']);
        $data += ['level' => 1, 'hp_max' => 1, 'hp_current' => 1];

        // Todo o nada: si algo falla no queda un personaje a medias
        $character = DB::transaction(function () use ($request, $data, $claseId, $pivotSubclassId, $stats, $equipo, $conjuros, $manuales) {
            $character = Character::create($data);

            // Si se proporcionó una clase, adjuntarla en la tabla pivot con sus datos
            if ($claseId) {
                $character->clases()->attach($claseId, array_filter([
                    'level' => $data['level'] ?? 1,
                    'subclass_id' => $pivotSubclassId,
                ]));
            }

            if (!empty($stats)) {
                $character->stats()->sync(collect($stats)->mapWithKeys(fn ($s) => [$s['id'] => ['value' => $s['value']]])->all());
            }

            foreach ($equipo as $objeto) {
                $character->items()->attach($objeto['id'], [
                    'quantity' => $objeto['cantidad'] ?? 1, 'is_equipped' => $objeto['equipado'] ?? false,
                ]);
            }

            if ($conjuros) {
                $nuevo = new SubidaDeNivel(new Character(['level' => 1]), $request->user());
                $aprendidos = $nuevo->conjurosIniciales($claseId, $pivotSubclassId, array_column($conjuros, 'id'));
                $preparados = collect($conjuros)->where('preparado', true)->pluck('id');
                foreach ($aprendidos as $hechizo) {
                    $character->spells()->attach($hechizo['id'], [
                        'is_prepared' => $hechizo['level'] === 0 || $preparados->contains($hechizo['id']),
                    ]);
                }
            }

            $this->asignaFeatures($character);
            $character->sincronizaManuales($manuales);

            // Los PG de nivel 1 salen de la clase y de la Constitución con todos sus bonos
            if ($character->suma_origen && (int) $character->level === 1) {
                $personaje = Character::find($character->id);
                $clase = $personaje->clases->first();
                $ficha = new FichaCalculada($personaje, conObjetos: false);
                $character->hp_max = max(1, $clase->hit_die + $ficha->mod('CON'));
                $character->hp_current = $character->hp_max + $ficha->hpPorNivel();
                $character->save();
            }

            return $character;
        });

        return response()->json(new CharacterResource($character->fresh(Character::FICHA)), 201);
    }

    public function update(UpdateCharacterRequest $request)
    {
        $character = $request->personaje();
        $data = $request->validated();
        $manuales = $data['manual_codes'] ?? null;
        $stats = $data['stats'] ?? null;
        unset($data['manual_codes'], $data['stats']);
        if ($manuales !== null && isset($data['manual_code'])) {
            $manuales[] = $data['manual_code'];
        }

        DB::transaction(function () use ($character, $data, $manuales, $stats) {
            $cambiaOrigen = $stats !== null || array_intersect(['race_id', 'subrace_id', 'background_id', 'suma_origen'], array_keys($data));
            if (!$cambiaOrigen) {
                $character->update($data);
            } else {
                $character->conservandoPG(function () use ($character, $data, $stats) {
                    $anteriores = $this->rasgosDeRaza($character);
                    $character->update($data);
                    $character->unsetRelations();
                    if ($stats !== null) {
                        $character->stats()->syncWithoutDetaching(collect($stats)->mapWithKeys(fn ($s) => [$s['id'] => ['value' => $s['value']]])->all());
                    }
                    $nuevos = $this->rasgosDeRaza($character);
                    $character->passives()->detach(array_diff($anteriores, $nuevos));
                    $character->passives()->syncWithoutDetaching(array_diff($nuevos, $anteriores));
                });
            }
            if ($manuales !== null || $cambiaOrigen) {
                $character->sincronizaManuales($manuales);
            }
        });

        return response()->json([
            'message' => 'Personaje actualizado correctamente',
            'character' => new CharacterResource($character->fresh(Character::FICHA))
        ], 200);
    }

    // Se deshabilita en vez de borrarse: así se puede recuperar
    public function disable(Request $request, $id)
    {
        $character = Character::findOrFail($id);
        abort_unless($character->esDe($request->user()), 403, 'Este personaje no es tuyo');
        $character->forceFill(['enabled' => false, 'token_compartir' => null])->save();

        return response()->json(['message' => 'Personaje eliminado correctamente'], 200);
    }

    private function rasgosDeRaza(Character $character): array
    {
        return collect($character->race?->passives)
            ->concat(collect($character->subrace?->passives)->filter(fn ($p) => ($p->pivot->level_required ?? 1) <= $character->level))
            ->pluck('id')->unique()->values()->all();
    }

    private function asignaFeatures(Character $character): void
    {
        $level    = $character->level;
        $passives = collect();

        if ($character->race)
            $passives = $passives->merge($character->race->passives);

        if ($character->subrace)
            $passives = $passives->merge(
                $character->subrace->passives
                    ->filter(fn($p) => ($p->pivot->level_required ?? 1) <= $level)
            );

        foreach ($character->clases as $clase) {
            $charLevel = $clase->pivot->level ?? $level;
            $passives  = $passives->merge(
                $clase->passives
                    ->filter(fn($p) => ($p->pivot->level_required ?? 1) <= $charLevel)
            );
        }

        // La subclase está en el pivote character_clase
        foreach ($character->clases as $clase) {
            $subclase = Subclass::with('passives')->find($clase->pivot->subclass_id);
            if ($subclase)
                $passives = $passives->merge(
                    $subclase->passives->filter(fn($p) => $p->pivot->level_required <= $clase->pivot->level)
                );
        }

        $character->passives()->sync(
            $passives->pluck('id')->unique()->values()->toArray()
        );
    }
}

