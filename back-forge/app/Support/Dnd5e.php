<?php

namespace App\Support;

/**
 * ? Tablas generales de D&D 5e (manual de 2014), comunes a todas las clases.
 * ? Lo que cambia de una clase a otra está en la columna "progression" (ver Clase::reglas).
 */
class Dnd5e
{
    public const NIVEL_MAXIMO = 20;

    public const CARACTERISTICA_MAXIMA = 20;

    // Experiencia necesaria para tener cada nivel
    public const EXPERIENCIA = [
        1 => 0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
        85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
    ];

    // Espacios de conjuro por nivel de lanzador: [nivel 1, nivel 2...]
    private const ESPACIOS = [
        1 => [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2],
        [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1],
        [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
        [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
    ];

    private const DIVISOR = ['full' => 1, 'half' => 2, 'third' => 3];

    // Magia de pacto (brujo): espacios que tiene y de qué nivel son. Se recuperan con un descanso corto
    public static function pacto(int $nivel): array
    {
        return [
            'total' => self::escalon([1 => 1, 2 => 2, 11 => 3, 17 => 4], $nivel),
            'nivel' => min(5, intdiv(max($nivel, 1) + 1, 2)),
        ];
    }

    public static function nivelMaximoDeConjuro(string $tipo, int $nivel): int
    {
        return $tipo === 'pact'
            ? self::pacto($nivel)['nivel']
            : max([0, ...array_keys(self::espacios([[$tipo, $nivel]]))]);
    }

    /**
     * ? Conjuros que se pueden tener preparados a la vez con una clase que prepara: modificador + nivel de clase
     * ? (la mitad o un tercio en las que lanzan a medias), mínimo 1. Antes de tener espacios no prepara ninguno.
     */
    public static function preparados(string $tipo, int $nivel, int $modificador): int
    {
        return self::nivelMaximoDeConjuro($tipo, $nivel)
            ? max(1, $modificador + intdiv($nivel, self::DIVISOR[$tipo] ?? 1))
            : 0;
    }

    public static function competencia(int $nivel): int
    {
        return 2 + intdiv(max($nivel, 1) - 1, 4);
    }

    public static function modificador(int $valor): int
    {
        return (int) floor(($valor - 10) / 2);
    }

    // "Wisdom" y "WIS" => WIS
    public static function siglas(string $caracteristica): string
    {
        return strtoupper(substr($caracteristica, 0, 3));
    }

    /**
     * ? Valor de una tabla por escalones: {"1": 3, "4": 4} da 3 del nivel 1 al 3 y 4 desde el 4.
     */
    public static function escalon(array $tabla, int $nivel, mixed $porDefecto = 0): mixed
    {
        $alcanzados = array_filter(array_keys($tabla), fn ($desde) => $desde <= $nivel);

        return $alcanzados ? $tabla[max($alcanzados)] : $porDefecto;
    }

    /**
     * ? Con una sola clase lanzadora se usa su tabla (redondea hacia arriba); con varias, las de
     * ? multiclase (suma los niveles redondeando hacia abajo).
     *
     * @param array<array{0: ?string, 1: int}> $lanzadores [tipo (full, half, third o null), nivel en la clase]
     * @return array<int, int> nivel de conjuro => espacios
     */
    public static function espacios(array $lanzadores): array
    {
        $lanzadores = array_values(array_filter(
            $lanzadores,
            fn ($l) => isset(self::DIVISOR[$l[0]]) && $l[1] >= self::DIVISOR[$l[0]]
        ));

        $nivel = count($lanzadores) === 1
            ? (int) ceil($lanzadores[0][1] / self::DIVISOR[$lanzadores[0][0]])
            : array_sum(array_map(fn ($l) => intdiv($l[1], self::DIVISOR[$l[0]]), $lanzadores));

        $espacios = self::ESPACIOS[min($nivel, self::NIVEL_MAXIMO)] ?? [];

        return $espacios ? array_combine(range(1, count($espacios)), $espacios) : [];
    }
}
