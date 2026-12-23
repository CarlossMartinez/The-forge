<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateManualRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        // ! La ruta usa route model binding, así que esto es un Manual y no un string
        $manual = $this->route('manual');
        $manualCode = $manual instanceof \App\Models\Manual ? $manual->manual_code : $manual;

        return [
            'name'        => ['sometimes', 'string', Rule::unique('manuals', 'name')->ignore($manualCode, 'manual_code')],
            'description' => 'sometimes|string',
            'system'      => 'sometimes|string',
            'manual_type' => 'sometimes|string|in:Hombrew,Oficial,Premium',
            'is_active'   => 'sometimes|boolean',
            'user_id'     => 'sometimes|exists:users,id',
        ];
    }
}
