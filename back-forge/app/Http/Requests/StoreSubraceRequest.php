<?php

namespace App\Http\Requests;

use App\Rules\ModificadoresValidos;
use Illuminate\Foundation\Http\FormRequest;

class StoreSubraceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name'        => 'required|string',
            'description' => 'required|string',
            'race_id'     => 'required|integer|exists:races,id',
            'manual_code' => 'required|string|exists:manuals,manual_code',
            'modificadores' => ['nullable', 'array', new ModificadoresValidos()],
            'rasgos'         => 'sometimes|array|max:100',
            'rasgos.*.id'    => 'required|integer|distinct|exists:passives,id',
            'rasgos.*.nivel' => 'sometimes|integer|min:1|max:20',
        ];
    }
}
