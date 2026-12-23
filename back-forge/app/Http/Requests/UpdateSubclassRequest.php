<?php

namespace App\Http\Requests;

use App\Models\Subclass;
use App\Rules\ClaseUsable;
use App\Rules\ModificadoresValidos;
use Illuminate\Foundation\Http\FormRequest;

class UpdateSubclassRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $claseActual = Subclass::find($this->route('id'))?->clase_id;

        return [
            'name'        => 'sometimes|string',
            'description' => 'sometimes|string',
            'clase_id'    => ['bail', 'sometimes', 'integer', 'exists:clases,id', new ClaseUsable($this->user(), $claseActual)],
            'manual_code' => 'sometimes|string|exists:manuals,manual_code',
            'modificadores' => ['nullable', 'array', new ModificadoresValidos()],
            'rasgos'         => 'sometimes|array|max:100',
            'rasgos.*.id'    => 'required|integer|distinct|exists:passives,id',
            'rasgos.*.nivel' => 'sometimes|integer|min:1|max:20',
        ];
    }
}
