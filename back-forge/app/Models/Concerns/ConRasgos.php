<?php

namespace App\Models\Concerns;

/**
 * ? Razas, subrazas, clases y subclases dan rasgos (passives), en general a partir de un nivel.
 */
trait ConRasgos
{
    /**
     * @param ?array<array{id: int, nivel?: int}> $rasgos null los deja como estaban
     */
    public function guardaRasgos(?array $rasgos): void
    {
        if ($rasgos === null) {
            return;
        }

        // race_passive no tiene nivel: los rasgos de raza son desde el nivel 1
        $conNivel = in_array('level_required', $this->passives()->getPivotColumns(), true);

        $this->passives()->sync(collect($rasgos)->mapWithKeys(fn (array $r) => [
            $r['id'] => $conNivel ? ['level_required' => $r['nivel'] ?? 1] : [],
        ])->all());
    }
}
