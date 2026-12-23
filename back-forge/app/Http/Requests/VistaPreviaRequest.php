<?php

namespace App\Http\Requests;

/**
 * ? Un personaje a medio crear: las mismas reglas que al guardarlo, pero aún puede no tener nombre.
 */
class VistaPreviaRequest extends StoreCharacterRequest
{
    public function rules(): array
    {
        return [...parent::rules(), 'name' => 'nullable|string|max:50'];
    }
}
