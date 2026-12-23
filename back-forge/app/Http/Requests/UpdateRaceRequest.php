<?php

namespace App\Http\Requests;

use App\Rules\ModificadoresValidos;
use Illuminate\Foundation\Http\FormRequest;

class UpdateRaceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name'        => 'sometimes|string',
            'description' => 'sometimes|string',
            'manual_code' => 'sometimes|string|exists:manuals,manual_code',
            'modificadores' => ['nullable', 'array', new ModificadoresValidos()],
            'rasgos'         => 'sometimes|array|max:100',
            'rasgos.*.id'    => 'required|integer|distinct|exists:passives,id',
            'rasgos.*.nivel' => 'sometimes|integer|min:1|max:20',
        ];
    }
}
