<?php

namespace App\Http\Requests;

use App\Models\Background;
use App\Models\Clase;
use App\Models\Item;
use App\Models\Manual;
use App\Models\Race;
use App\Models\Subclass;
use App\Models\Subrace;
use App\Rules\ElementoUsable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Contracts\Validation\Validator;
class StoreCharacterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        // Todo tiene que ser del mismo apartado que la clase
        $dragonBall = (bool) Clase::with('manual')->find($this->integer('clase_id'))?->manual->esDragonBall();
        $usable = fn (string $modelo) => new ElementoUsable($this->user(), $modelo, dragonBall: $dragonBall);

        return [
            'name'         => 'required|string|max:50',
            'description'  => 'nullable|string|max:1000',
            'level'        => 'sometimes|integer|min:1|max:20',
            'experience'   => 'sometimes|integer|min:0',
            'hp_max'       => 'integer|min:1',
            'hp_current'   => 'integer|min:0',
            'hp_temp'      => 'integer|min:0',
            'alignment'    => 'nullable|string|max:20',
            'image'        => 'nullable|string|max:255',
            'user_id'      => 'sometimes|integer|exists:users,id',
            'race_id'      => ['bail', 'nullable', 'integer', 'exists:races,id', $usable(Race::class)],
            'subrace_id'   => ['bail', 'nullable', 'integer', 'exists:subraces,id', $usable(Subrace::class)],
            'background_id'=> ['bail', 'nullable', 'integer', 'exists:backgrounds,id', $usable(Background::class)],
            'clase_id'     => ['bail', 'required', 'integer', 'exists:clases,id', $usable(Clase::class)],
            'subclass_id'  => ['bail', 'nullable', 'integer', 'exists:subclasses,id', $usable(Subclass::class)],
            'manual_code' => ['bail', 'nullable', 'string', 'exists:manuals,manual_code', $usable(Manual::class)],
            'manual_codes'   => 'sometimes|array',
            'manual_codes.*' => ['bail', 'string', 'distinct', 'exists:manuals,manual_code', $usable(Manual::class)],
            'stats'          => 'sometimes|array',
            'stats.*.id'     => 'required_with:stats|integer|exists:stats,id',
            'stats.*.value'  => 'required_with:stats|integer|min:1|max:30',
            'suma_origen'  => 'sometimes|boolean',
            'elecciones'   => 'sometimes|array|max:60',
            'elecciones.*' => 'array|max:20',
            'elecciones.*.*' => 'string|max:100',
            'equipo'            => 'sometimes|array|max:100',
            'equipo.*.id'       => ['bail', 'required', 'integer', 'distinct', 'exists:items,id', $usable(Item::class)],
            'equipo.*.cantidad' => 'sometimes|integer|min:1|max:9999',
            'equipo.*.equipado' => 'sometimes|boolean',
            'conjuros'             => 'sometimes|array|max:100',
            'conjuros.*.id'        => 'required|integer|distinct',
            'conjuros.*.preparado' => 'sometimes|boolean',
            ...UpdateCharacterRequest::DETALLES,
        ];
    }

    protected function prepareForValidation(): void
    {
        // Sin alineamiento se queda en Neutral, el valor por defecto de la tabla
        if (!$this->filled('alignment')) {
            $this->merge(['alignment' => 'Neutral']);
        }
    }

    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            $this->compruebaHijo($validator, 'subrace_id', Subrace::class, 'race_id', 'Esa subraza no es de la raza elegida.');
            $this->compruebaHijo($validator, 'subclass_id', Subclass::class, 'clase_id', 'Esa subclase no es de la clase elegida.');

            $nivel = Clase::find($this->input('clase_id'))->reglas()['subclass_level'];
            if ($this->filled('subclass_id') && $this->integer('level', 1) < $nivel) {
                $validator->errors()->add('subclass_id', "La subclase de esta clase se elige en el nivel $nivel.");
            }
        }];
    }

    private function compruebaHijo(Validator $validator, string $campo, string $modelo, string $padre, string $mensaje): void
    {
        if ($this->filled($campo) && (int) $modelo::find($this->input($campo))->$padre !== $this->integer($padre)) {
            $validator->errors()->add($campo, $mensaje);
        }
    }

    protected function failedValidation(Validator $validator)
    {
        throw new HttpResponseException(
            response()->json([
                'message' => 'Error de validación',
                'errors'  => $validator->errors()
            ], 422)
        );
    }
}
