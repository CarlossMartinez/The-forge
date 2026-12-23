<?php

namespace App\Http\Requests;

use App\Models\Clase;
use App\Rules\ModificadoresValidos;
use Illuminate\Foundation\Http\FormRequest;

class StoreClaseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name'                 => 'required|string',
            'description'          => 'required|string',
            'hit_die'              => 'required|integer|in:4,6,8,10,12',
            'spellcaster'          => 'required|boolean',
            'spellcasting_ability' => 'nullable|string|in:INT,WIS,CHA',
            'manual_code'          => 'required|string|exists:manuals,manual_code',
            'modificadores' => ['nullable', 'array', new ModificadoresValidos()],
            ...Clase::reglasProgresion(),
            'rasgos'         => 'sometimes|array|max:100',
            'rasgos.*.id'    => 'required|integer|distinct|exists:passives,id',
            'rasgos.*.nivel' => 'sometimes|integer|min:1|max:20',
        ];
    }
}
