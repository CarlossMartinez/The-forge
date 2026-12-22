<?php

namespace App\Http\Requests;

use App\Models\Background;
use App\Models\Character;
use App\Models\Clase;
use App\Models\Manual;
use App\Models\Race;
use App\Models\Subclass;
use App\Models\Subrace;
use App\Rules\ElementoUsable;
use Illuminate\Foundation\Http\FormRequest;

class UpdateCharacterRequest extends FormRequest
{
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
        return (int) $this->user()->role_id === 1
            || (int) $this->personaje()->user_id === (int) $this->user()->id;
    }

    public function rules(): array
    {
        // Lo que el personaje ya tenía se puede conservar aunque su manual se haya desactivado
        $personaje = $this->personaje();
        $manuales = $personaje->manuals->modelKeys();

        return [
            'name'          => 'sometimes|string',
            'description'   => 'sometimes|string',
            'level'         => 'sometimes|integer|min:1|max:20',
            'experience'    => 'sometimes|integer|min:0',
            'hp_max'        => 'sometimes|integer|min:1',
            'hp_current'    => 'sometimes|integer|min:0',
            'hp_temp'       => 'sometimes|integer|min:0',
            'alignment'     => 'sometimes|string',
            'image'         => 'nullable|string|max:255',
            'enabled'       => 'sometimes|boolean',
            'race_id'       => ['bail', 'nullable', 'integer', 'exists:races,id', new ElementoUsable($this->user(), Race::class, [$personaje->race_id])],
            'subrace_id'    => ['bail', 'nullable', 'integer', 'exists:subraces,id', new ElementoUsable($this->user(), Subrace::class, [$personaje->subrace_id])],
            'background_id' => ['bail', 'nullable', 'integer', 'exists:backgrounds,id', new ElementoUsable($this->user(), Background::class, [$personaje->background_id])],
            'clase_id'      => ['bail', 'sometimes', 'integer', 'exists:clases,id', new ElementoUsable($this->user(), Clase::class)],
            'subclass_id'   => ['bail', 'nullable', 'integer', 'exists:subclasses,id', new ElementoUsable($this->user(), Subclass::class)],
            'manual_code'   => ['bail', 'sometimes', 'string', 'exists:manuals,manual_code', new ElementoUsable($this->user(), Manual::class, $manuales)],
            'manual_codes'   => 'sometimes|array',
            'manual_codes.*' => ['bail', 'string', 'distinct', 'exists:manuals,manual_code', new ElementoUsable($this->user(), Manual::class, $manuales)],
        ];
    }
}
