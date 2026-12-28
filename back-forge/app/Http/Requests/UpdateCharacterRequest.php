<?php

namespace App\Http\Requests;

use App\Models\Background;
use App\Models\Character;
use App\Models\Manual;
use App\Models\Race;
use App\Models\Subrace;
use App\Rules\ElementoUsable;
use Illuminate\Foundation\Http\FormRequest;

class UpdateCharacterRequest extends FormRequest
{
    // Lo que se edita desde la ficha, sin reglas propias
    public const DETALLES = [
        'detalles'       => 'nullable|array',
        // Estos dos, solo en Dragon Ball
        'detalles.almas'        => 'nullable|string|max:1000',
        'detalles.faccion'      => 'nullable|string|max:1000',
        'detalles.personalidad' => 'nullable|string|max:3000',
        'detalles.ideales'      => 'nullable|string|max:3000',
        'detalles.vinculos'     => 'nullable|string|max:3000',
        'detalles.defectos'     => 'nullable|string|max:3000',
        'detalles.apariencia'   => 'nullable|string|max:3000',
        'detalles.historia'     => 'nullable|string|max:20000',
        'detalles.notas'        => 'nullable|string|max:20000',
        'monedas'    => 'nullable|array',
        'monedas.pc' => 'nullable|integer|min:0|max:9999999',
        'monedas.pp' => 'nullable|integer|min:0|max:9999999',
        'monedas.pe' => 'nullable|integer|min:0|max:9999999',
        'monedas.po' => 'nullable|integer|min:0|max:9999999',
        'monedas.ppt' => 'nullable|integer|min:0|max:9999999',
    ];

    private ?Character $personaje = null;

    /**
     * ! Con las rutas cacheadas (Docker) no se ejecutan los Route::bind de routes/api.php
     * ! y el parámetro llega como texto, por eso se busca aquí.
     */
    public function personaje(): Character
    {
        $valor = $this->route('characterUpdateDestroy');

        return $this->personaje ??= match (true) {
            $valor instanceof Character => $valor,
            is_numeric($valor) => Character::findOrFail($valor),
            default => Character::where('name', $valor)->firstOrFail(),
        };
    }

    // Solo el dueño del personaje o un admin
    public function authorize(): bool
    {
        return $this->personaje()->esDe($this->user());
    }

    public function rules(): array
    {
        // Lo que el personaje ya tenía se puede conservar aunque su manual se haya desactivado
        $personaje = $this->personaje();
        $manuales = $personaje->manuals->modelKeys();
        $usable = fn (string $modelo, array $actuales) => new ElementoUsable($this->user(), $modelo, $actuales, $personaje->esDragonBall());

        return [
            'name'          => 'sometimes|string|max:50',
            'description'   => 'nullable|string|max:1000',
            'level'         => 'sometimes|integer|min:1|max:20',
            'experience'    => 'sometimes|integer|min:0',
            'hp_max'        => 'sometimes|integer|min:1',
            'hp_current'    => 'sometimes|integer|min:0',
            'hp_temp'       => 'sometimes|integer|min:0',
            'alignment'     => 'sometimes|string|max:20',
            'image'         => 'nullable|string|max:255',
            'enabled'       => 'sometimes|boolean',
            'race_id'       => ['bail', 'nullable', 'integer', 'exists:races,id', $usable(Race::class, [$personaje->race_id])],
            'subrace_id'    => ['bail', 'nullable', 'integer', 'exists:subraces,id', $usable(Subrace::class, [$personaje->subrace_id])],
            'background_id' => ['bail', 'nullable', 'integer', 'exists:backgrounds,id', $usable(Background::class, [$personaje->background_id])],
            'manual_code'   => ['bail', 'sometimes', 'string', 'exists:manuals,manual_code', $usable(Manual::class, $manuales)],
            'manual_codes'   => 'sometimes|array',
            'manual_codes.*' => ['bail', 'string', 'distinct', 'exists:manuals,manual_code', $usable(Manual::class, $manuales)],
            'suma_origen'   => 'sometimes|boolean',
            'stats'         => 'sometimes|array',
            'stats.*.id'    => 'required_with:stats|integer|distinct|exists:stats,id',
            'stats.*.value' => 'required_with:stats|integer|min:1|max:30',
            'ac_manual'     => 'nullable|integer|min:0|max:50',
            'inspiracion'   => 'sometimes|boolean',
            'estados'             => 'sometimes|array',
            'estados.lista'       => 'sometimes|array|max:20',
            'estados.lista.*'     => 'string|max:30',
            'estados.agotamiento' => 'sometimes|integer|min:0|max:6',
            'salvaciones_muerte'        => 'sometimes|array',
            'salvaciones_muerte.exitos' => 'required_with:salvaciones_muerte|integer|min:0|max:3',
            'salvaciones_muerte.fallos' => 'required_with:salvaciones_muerte|integer|min:0|max:3',
            'recursos_gastados'   => 'sometimes|array|max:50',
            'recursos_gastados.*' => 'integer|min:0|max:1000',
            ...self::DETALLES,
        ];
    }
}
