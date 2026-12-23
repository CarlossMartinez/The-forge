<?php

namespace App\Rules;

use App\Support\Modificadores;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class ModificadoresValidos implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($error = Modificadores::error($value)) {
            $fail($error);
        }
    }
}
