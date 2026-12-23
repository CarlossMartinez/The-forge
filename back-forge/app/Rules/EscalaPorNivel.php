<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

// Una tabla por escalones: {"1": 2, "4": 3} (ver Dnd5e::escalon)
class EscalaPorNivel implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        foreach ((array) $value as $nivel => $cantidad) {
            if (!is_int($nivel) || $nivel < 1 || $nivel > 20 || !is_int($cantidad) || $cantidad < 0 || $cantidad > 100) {
                $fail('Las cantidades por nivel tienen que ser como 1:2, 4:3.');

                return;
            }
        }
    }
}
