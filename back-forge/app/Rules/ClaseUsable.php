<?php

namespace App\Rules;

use App\Models\Clase;
use App\Models\User;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * ? Una subclase puede colgar de una clase de OTRO manual, siempre que el usuario pueda usarlo
 * ? (es suyo, está activo, o el usuario es admin). Ver Manual::scopeUsablesPor.
 */
class ClaseUsable implements ValidationRule
{
    /**
     * @param int|null $claseActual clase que ya tenía la subclase: se puede conservar aunque su manual se haya desactivado
     */
    public function __construct(private ?User $user, private ?int $claseActual = null)
    {
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($this->claseActual !== null && (int) $value === $this->claseActual) {
            return;
        }

        $usable = $this->user && Clase::whereKey($value)
            ->whereHas('manual', fn ($q) => $q->usablesPor($this->user))
            ->exists();

        if (!$usable) {
            $fail('No puedes usar esta clase: su manual no es tuyo y no está activo.');
        }
    }
}
