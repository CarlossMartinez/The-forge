<?php

namespace App\Http\Requests;

use App\Models\Character;
use Illuminate\Foundation\Http\FormRequest;

/**
 * ? Aquí solo se comprueban permisos y tipos. Las reglas de D&D dependen del personaje: ver SubidaDeNivel.
 */
class LevelUpRequest extends FormRequest
{
    // Solo el dueño del personaje o un admin
    public function authorize(): bool
    {
        $personaje = Character::findOrFail($this->route('id'));

        return (int) $this->user()->role_id === 1 || (int) $personaje->user_id === (int) $this->user()->id;
    }

    public function rules(): array
    {
        if ($this->isMethod('get')) {
            return [
                'clase_id'    => 'nullable|integer',
                'subclass_id' => 'nullable|integer',
            ];
        }

        return [
            'nivel'       => 'required|integer',
            'clase_id'    => 'required|integer',
            'subclass_id' => 'nullable|integer',
            'hp_metodo'   => 'required|in:media,dado',
            'hp_tirada'   => 'required_if:hp_metodo,dado|nullable|integer|min:1',
            'mejora'                          => 'nullable|array',
            'mejora.feat_id'                  => 'nullable|integer',
            'mejora.caracteristicas'          => 'nullable|array',
            'mejora.caracteristicas.*.id'     => 'required|integer|distinct',
            'mejora.caracteristicas.*.puntos' => 'required|integer|in:1,2',
            'hechizos'         => 'nullable|array',
            'hechizos.*'       => 'integer|distinct',
            'hechizo_olvidado' => 'nullable|integer',
        ];
    }
}
