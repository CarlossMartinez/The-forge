<?php

namespace App\Http\Requests;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;

class UpdateUserRequest extends FormRequest
{
    // Con el correo y los ids de proveedor se inicia sesión, y el rol da permisos: solo los cambia un admin
    private const SOLO_ADMIN = ['github_id', 'email', 'role_id'];

    public function usuario(): User
    {
        return User::deRuta($this->route('userUpdateDestroy')) ?? abort(404, 'Usuario no encontrado');
    }

    public function authorize(): bool
    {
        $yo = $this->user();

        return $yo->esAdmin() || (int) User::deRuta($this->route('userUpdateDestroy'))?->id === (int) $yo->id;
    }

    public function rules(): array
    {
        $id = $this->usuario()->id;
        $reglas = [
            'github_id' => 'nullable|integer|unique:users,github_id,' . $id,
            'username'  => 'sometimes|string|max:30|unique:users,username,' . $id,
            'email'     => 'sometimes|email|max:100|unique:users,email,' . $id,
            'image'     => 'nullable|string|max:255',
            'role_id'   => 'sometimes|integer|exists:roles,id',
        ];

        if (!$this->user()->esAdmin()) {
            foreach (self::SOLO_ADMIN as $campo) {
                $reglas[$campo] = 'prohibited';
            }
        }

        return $reglas;
    }
}
