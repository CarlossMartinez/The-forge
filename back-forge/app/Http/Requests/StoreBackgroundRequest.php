<?php

namespace App\Http\Requests;

use App\Rules\ModificadoresValidos;
use Illuminate\Foundation\Http\FormRequest;

class StoreBackgroundRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'name'        => 'required|string',
            'description' => 'required|string',
            'manual_code' => 'required|string|exists:manuals,manual_code',
            'modificadores' => ['nullable', 'array', new ModificadoresValidos()],
            'datos'       => 'nullable|array',
            'datos.oro'   => 'nullable|integer|min:0|max:100000',
        ];
    }
}
