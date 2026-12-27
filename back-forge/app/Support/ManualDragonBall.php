<?php

namespace App\Support;

use App\Models\Feat;
use App\Models\Manual;
use App\Models\Spell;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * ? El manual de Dragon Ball: lo que está en manuals.datos y las búsquedas por nombre que piden sus modificadores.
 * ? Hay uno por petición (ver AppServiceProvider), así solo se lee una vez aunque se calculen muchas fichas.
 */
class ManualDragonBall
{
    public const CODIGO = 'DBDD';

    private const CLASES = ['Class-Up', 'Super Class-Up', 'Ultimate Class-Up'];

    private ?array $datos = null;

    private ?Collection $transformaciones = null;

    private ?Collection $conjuros = null;

    public function datos(string $clave): array
    {
        $this->datos ??= Manual::find(self::CODIGO)?->datos ?? [];

        return $this->datos[$clave] ?? [];
    }

    // El id sale del nombre, así sigue valiendo si el manual cambia de orden. Es el mismo que en la aplicación móvil
    public static function idDe(string $transformacion): int
    {
        return hexdec(hash('fnv1a32', "transformacion:$transformacion"));
    }

    /**
     * @return Collection<int, array> por id. Cada clase con su nombre y lo que cuesta en total: suma lo de las anteriores
     */
    public function transformaciones(): Collection
    {
        return $this->transformaciones ??= collect($this->datos('transformaciones'))->map(function (array $t) {
            $coste = 0;
            $t['id'] = self::idDe($t['name']);
            $t['clases'] = array_map(function (array $c) use (&$coste) {
                // Con un mínimo y un máximo, los puntos los elige el jugador
                $coste = is_array($c['pb']) ? $c['pb'] : $coste + $c['pb'];

                return [...$c, 'nombre' => self::CLASES[$c['nivel'] - 1], 'coste' => $coste];
            }, $t['clases']);

            return $t;
        })->keyBy('id');
    }

    /**
     * @return Collection<int, Spell> por id, ordenados por nivel y nombre
     */
    public function conjuros(): Collection
    {
        return $this->conjuros ??= Spell::with('classes:id,name', 'subclasses:id')->where('manual_code', self::CODIGO)->get()->toBase()
            ->sortBy(fn (Spell $s) => [$s->level, Str::lower(Str::ascii($s->name))])->keyBy('id');
    }

    /**
     * ? Los que cumplen {"clase": "Mago", "escuelas": ["Abjuración"], "desde": 0, "nivel": 1}. Sin "desde", solo los de ese nivel.
     */
    public function conjurosDe(array $de): Collection
    {
        return $this->conjuros()->filter(fn (Spell $s) => $s->level >= ($de['desde'] ?? $de['nivel']) && $s->level <= $de['nivel']
            && (empty($de['clase']) || $s->classes->contains('name', $de['clase']))
            && (empty($de['escuelas']) || in_array($s->school, $de['escuelas'], true)));
    }

    public function dotes(array $nombres): Collection
    {
        return $nombres ? Feat::where('manual_code', self::CODIGO)->whereIn('name', $nombres)->get()->toBase() : collect();
    }
}
