<?php

namespace App\Support;

/**
 * ? Lo que tira un conjuro (columna "datos" de spells). Todo es opcional: un conjuro sin datos solo tiene texto.
 * ? ataque: "distancia" o "cuerpo" · salvacion: característica con la que se resiste · mitad: si la supera recibe la mitad
 * ? dano y tipo_dano, dano2 y tipo_dano2 (los que hacen dos tipos a la vez) · cura · suma_mod: añade la característica de lanzamiento
 * ? rayos: cuántas veces se tira por separado (Rayo abrasador, Proyectil mágico)
 * ? escala: lo que crece en los niveles 5, 11 y 17 del personaje, "dano" o "rayos" (trucos)
 * ? por_nivel y rayos_por_nivel: lo que se añade al gastar un espacio mayor, por cada nivel o cada "cada" niveles
 */
class TiradaDeConjuro
{
    // "8d6", "10d6+40", "20"
    private const FORMULA = 'regex:/^\d{1,3}(d\d{1,3})?(\+\d{1,3}(d\d{1,3})?){0,3}$/';

    public const REGLAS = [
        'datos'                 => 'nullable|array',
        'datos.ataque'          => 'nullable|string|in:distancia,cuerpo',
        'datos.salvacion'       => 'nullable|string|in:STR,DEX,CON,INT,WIS,CHA',
        'datos.mitad'           => 'nullable|boolean',
        'datos.dano'            => ['nullable', 'string', 'max:20', self::FORMULA],
        'datos.tipo_dano'       => 'nullable|string|max:30',
        'datos.dano2'           => ['nullable', 'string', 'max:20', self::FORMULA],
        'datos.tipo_dano2'      => 'nullable|string|max:30',
        'datos.cura'            => ['nullable', 'string', 'max:20', self::FORMULA],
        'datos.suma_mod'        => 'nullable|boolean',
        'datos.rayos'           => 'nullable|integer|min:1|max:20',
        'datos.rayos_por_nivel' => 'nullable|integer|min:0|max:10',
        'datos.escala'          => 'nullable|string|in:dano,rayos',
        'datos.por_nivel'       => ['nullable', 'string', 'max:20', self::FORMULA],
        'datos.cada'            => 'nullable|integer|min:1|max:9',
    ];

    /**
     * ? Lo que se tira al lanzarlo con un espacio de cada nivel de $niveles.
     *
     * @param array<int> $niveles niveles de espacio con los que lo puede lanzar
     * @return array<array{nivel: int, rayos: int, dano: ?string, dano2: ?string, cura: ?string}>
     */
    public static function opciones(array $datos, int $nivelConjuro, array $niveles, int $nivelPersonaje, int $mod): array
    {
        // Si gastar más no cambia la tirada basta con el espacio más bajo
        if (empty($datos['por_nivel']) && empty($datos['rayos_por_nivel'])) {
            $niveles = [min($niveles)];
        }

        return array_map(fn (int $nivel) => ['nivel' => $nivel, ...self::conEspacio($datos, $nivel - $nivelConjuro, $nivelPersonaje, $mod)], $niveles);
    }

    private static function conEspacio(array $datos, int $deMas, int $nivelPersonaje, int $mod): array
    {
        $pasos = intdiv($deMas, max(1, (int) ($datos['cada'] ?? 1)));
        $escalon = Dnd5e::escalon([1 => 1, 5 => 2, 11 => 3, 17 => 4], $nivelPersonaje);
        $escala = $datos['escala'] ?? null;
        $principal = empty($datos['dano']) ? 'cura' : 'dano';

        $formula = function (string $clave) use ($datos, $pasos, $escalon, $escala, $mod, $principal) {
            if (empty($datos[$clave])) {
                return null;
            }
            $partes = self::partes($datos[$clave], $escala === 'dano' ? $escalon : 1);
            if ($clave === $principal) {
                foreach (self::partes($datos['por_nivel'] ?? '0') as $dado => $n) {
                    $partes[$dado] = ($partes[$dado] ?? 0) + $n * $pasos;
                }
                $partes[0] += empty($datos['suma_mod']) ? 0 : $mod;
            }

            return self::texto($partes);
        };

        return [
            'rayos' => ((int) ($datos['rayos'] ?? 1) ?: 1) * ($escala === 'rayos' ? $escalon : 1) + (int) ($datos['rayos_por_nivel'] ?? 0) * $deMas,
            'dano'  => $formula('dano'),
            'dano2' => $formula('dano2'),
            'cura'  => $formula('cura'),
        ];
    }

    // "10d6+40" => [6 => 10, 0 => 40]: cuántos dados de cada tipo, y en 0 lo que se suma sin tirar
    private static function partes(string $formula, int $veces = 1): array
    {
        $partes = [0 => 0];
        foreach (explode('+', $formula) as $trozo) {
            [$n, $caras] = [...array_map('intval', explode('d', $trozo)), 0];
            $partes[$caras] = ($partes[$caras] ?? 0) + $n * ($caras ? $veces : 1);
        }

        return $partes;
    }

    private static function texto(array $partes): string
    {
        $fijo = $partes[0];
        unset($partes[0]);
        $dados = implode('+', array_map(fn ($caras, $n) => "{$n}d{$caras}", array_keys(array_filter($partes)), array_filter($partes)));
        if ($dados === '') {
            return (string) max(0, $fijo);
        }

        return $dados . ($fijo ? sprintf('%+d', $fijo) : '');
    }
}
