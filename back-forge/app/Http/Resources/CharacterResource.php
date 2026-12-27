<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use App\Models\Subclass;
use App\Services\FichaCalculada;
use App\Support\Dnd5e;

class CharacterResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        // Resolver nombre de subraza y subclase (incluye buscar subclase desde el pivot de clases)
        $subraceName = $this->subrace ? $this->subrace->name : null;

        $subclassName = null;
        if ($this->relationLoaded('subclass') && $this->subclass) {
            $subclassName = $this->subclass->name;
        } elseif ($this->relationLoaded('clases') && $this->clases->isNotEmpty()) {
            foreach ($this->clases as $clase) {
                $pivotSubclassId = $clase->pivot->subclass_id ?? null;
                if ($pivotSubclassId) {
                    if ($clase->relationLoaded('subclass')) {
                        $found = $clase->subclass->firstWhere('id', $pivotSubclassId);
                        if ($found) { $subclassName = $found->name; break; }
                    } else {
                        $found = Subclass::find($pivotSubclassId);
                        if ($found) { $subclassName = $found->name; break; }
                    }
                }
            }
        }

        $ficha = new FichaCalculada($this->resource);
        $calculo = $ficha->datos();

        return [
            'id'           => $this->id,
            'name'         => $this->name,
            'description'  => $this->description,
            'level'        => $this->level,
            'experience'   => $this->experience,
            'hp_max'       => $this->hp_max,
            'hp_current'   => $this->hp_current,
            'hp_temp'      => $this->hp_temp,
            'alignment'    => $this->alignment,
            'image'        => $this->image,
            'enabled'      => $this->enabled,
            'suma_origen'  => (bool) $this->suma_origen,
            'ac_manual'    => $this->ac_manual,
            'inspiracion'  => (bool) $this->inspiracion,
            'detalles'     => (object) ($this->detalles ?? []),
            'monedas'      => (object) ($this->monedas ?? []),
            'estados'      => ['lista' => $this->estados['lista'] ?? [], 'agotamiento' => $this->estados['agotamiento'] ?? 0],
            'salvaciones_muerte' => ['exitos' => $this->salvaciones_muerte['exitos'] ?? 0, 'fallos' => $this->salvaciones_muerte['fallos'] ?? 0],
            'compartido'   => $this->when($this->esDe($request->user()), $this->token_compartir),
            'ficha'        => $calculo,
            'apartado'     => $this->esDragonBall() ? 'dragonball' : 'dnd',
            'poder'        => $ficha->poder?->datos(),
            'proficiency_bonus' => Dnd5e::competencia($this->level),
            'escalas'      => $this->whenLoaded('clases', fn () => (object) $this->clases
                ->flatMap(fn ($clase) => $clase->escalasEnNivel((int) $clase->pivot->level))->all()),
            'spell_slots'  => $this->whenLoaded('clases', fn () => $this->espacios()),
            'manual_code'  => $this->manual_code,
            'manuals'      => $this->whenLoaded('manuals', fn () => $this->manuals->map->only('manual_code', 'name')),
            'subrace_name' => $subraceName,
            'user'         => new UserResource($this->whenLoaded('user')),
            'race'         => new RaceResource($this->whenLoaded('race')),
            'subrace'      => new SubraceResource($this->whenLoaded('subrace')),
            'subclass_name'=> $subclassName,
            'background'   => new BackgroundResource($this->whenLoaded('background')),
            'clases'       => ClaseResource::collection($this->whenLoaded('clases')),
            'subclass'     => new SubclassResource($this->whenLoaded('subclass')),
            'stats'        => CharacterStatResource::collection($this->stats),
            'spells'       => $this->whenLoaded('spells', fn () => $ficha->spells->map(fn ($s) => [
                ...(new SpellResource($s))->resolve($request),
                // Lo da un origen, una dote... y no se puede quitar
                'dado' => (bool) $ficha->poder?->loDan($s),
            ])->all()),
            'items'        => ItemResource::collection($this->whenLoaded('items')),
            'feats'        => FeatResource::collection($ficha->feats),
            'passives'     => PassiveResource::collection($this->whenLoaded('passives')),
            'proeficiencies' => ProeficiencyResource::collection($this->whenLoaded('proeficiencies')),
        ];
    }

    private function espacios(): array
    {
        $usados = $this->spellSlots->pluck('slots_used', 'spell_level');

        return collect($this->espaciosDeConjuro())
            ->map(fn ($total, $nivel) => ['spell_level' => $nivel, 'total' => $total, 'used' => $usados[$nivel] ?? 0])
            ->values()->all();
    }
}
