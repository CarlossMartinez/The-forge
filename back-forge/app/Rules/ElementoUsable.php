<?php

namespace App\Rules;

use App\Models\Manual;
use App\Models\User;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * ? Un personaje puede combinar elementos (razas, clases, trasfondos...) de cualquier manual que el
 * ? usuario pueda usar. También sirve para el propio manual. Ver Manual::scopeUsablesPor.
 */
class ElementoUsable implements ValidationRule
{
    /**
     * @param class-string<\Illuminate\Database\Eloquent\Model> $modelo modelo con columna manual_code
     * @param array $actuales claves que el personaje ya tenía: se conservan aunque su manual se haya desactivado
     * @param ?bool $dragonBall si tiene que ser del apartado de Dragon Ball (true) o del de D&D (false). null no lo mira
     */
    public function __construct(private ?User $user, private string $modelo, private array $actuales = [], private ?bool $dragonBall = null)
    {
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (in_array((string) $value, array_map('strval', $this->actuales), true)) {
            return;
        }

        $usable = $this->user && $this->modelo::whereKey($value)
            ->whereIn('manual_code', Manual::usablesPor($this->user)
                ->when($this->dragonBall !== null, fn ($q) => $q->delApartado($this->dragonBall))->select('manual_code'))
            ->exists();

        if (!$usable) {
            $fail('No puedes usar este contenido: su manual no es tuyo y no está activo, o es de otro apartado.');
        }
    }
}
