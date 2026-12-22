<?php

namespace App\Http\Requests;

use App\Models\Background;
use App\Models\Clase;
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
        return [
            'name'         => 'required|string',
            'description'  => 'nullable|string',
            'level'        => 'sometimes|integer|min:1|max:20',
            'experience'   => 'sometimes|integer|min:0',
            'hp_max'       => 'integer|min:1',
            'hp_current'   => 'integer|min:0',
            'hp_temp'      => 'integer|min:0',
            'alignment'    => 'required|string',
            'image'        => 'nullable|string|max:255',
            'user_id'      => 'required|integer|exists:users,id',
            'race_id'      => ['bail', 'nullable', 'integer', 'exists:races,id', new ElementoUsable($this->user(), Race::class)],
            'subrace_id'   => ['bail', 'nullable', 'integer', 'exists:subraces,id', new ElementoUsable($this->user(), Subrace::class)],
            'background_id'=> ['bail', 'nullable', 'integer', 'exists:backgrounds,id', new ElementoUsable($this->user(), Background::class)],
            'clase_id'     => ['bail', 'required', 'integer', 'exists:clases,id', new ElementoUsable($this->user(), Clase::class)],
            'subclass_id'  => ['bail', 'nullable', 'integer', 'exists:subclasses,id', new ElementoUsable($this->user(), Subclass::class)],
            'manual_code' => ['bail', 'nullable', 'string', 'exists:manuals,manual_code', new ElementoUsable($this->user(), Manual::class)],
            'manual_codes'   => 'sometimes|array',
            'manual_codes.*' => ['bail', 'string', 'distinct', 'exists:manuals,manual_code', new ElementoUsable($this->user(), Manual::class)],
            'stats'          => 'sometimes|array',
            'stats.*.id'     => 'required_with:stats|integer|exists:stats,id',
            'stats.*.value'  => 'required_with:stats|integer|min:1',        ];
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
