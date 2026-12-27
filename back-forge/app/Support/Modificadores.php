<?php

namespace App\Support;

/**
 * ? Un modificador es algo que cambia la ficha: ["tipo" => "caracteristica", "objetivo" => "DEX", "valor" => 2].
 * ? Los llevan razas, subrazas, trasfondos, clases, subclases, dotes, rasgos y objetos (columna "modificadores")
 * ? y los aplica App\Services\FichaCalculada.
 *
 * ? Campos comunes: objetivo, valor, escala ({"nivel": valor}, en vez de valor), nivel (desde qué nivel se aplica).
 * ? por_nivel multiplica el valor por el nivel.
 * ? En las clases, "primera" es solo si es la primera clase del personaje y "multiclase" solo si no lo es.
 * ? "elige" deja que decida el jugador: cantidad, que (el tipo que se aplica) y opciones.
 * ? Los que solo entiende el apartado de Dragon Ball están en App\Services\PoderDeBatalla: arte, conjuro, y elegir una dote,
 * ? un arte o un conjuro ("de" dice entre cuáles).
 */
class Modificadores
{
    // clave => [nombre, característica]
    public const HABILIDADES = [
        'acrobacias'      => ['Acrobacias', 'DEX'],
        'arcanos'         => ['Arcanos', 'INT'],
        'atletismo'       => ['Atletismo', 'STR'],
        'engano'          => ['Engaño', 'CHA'],
        'historia'        => ['Historia', 'INT'],
        'interpretacion'  => ['Interpretación', 'CHA'],
        'intimidacion'    => ['Intimidación', 'CHA'],
        'investigacion'   => ['Investigación', 'INT'],
        'juego_de_manos'  => ['Juego de Manos', 'DEX'],
        'medicina'        => ['Medicina', 'WIS'],
        'naturaleza'      => ['Naturaleza', 'INT'],
        'percepcion'      => ['Percepción', 'WIS'],
        'perspicacia'     => ['Perspicacia', 'WIS'],
        'persuasion'      => ['Persuasión', 'CHA'],
        'religion'        => ['Religión', 'INT'],
        'sigilo'          => ['Sigilo', 'DEX'],
        'supervivencia'   => ['Supervivencia', 'WIS'],
        'trato_animales'  => ['Trato con Animales', 'WIS'],
    ];

    public const CARACTERISTICAS = [
        'STR' => 'Fuerza', 'DEX' => 'Destreza', 'CON' => 'Constitución',
        'INT' => 'Inteligencia', 'WIS' => 'Sabiduría', 'CHA' => 'Carisma',
    ];

    // Qué va en "objetivo": característica, habilidad, texto libre, una de estas condiciones, o nada (null)
    public const TIPOS = [
        'caracteristica'        => 'caracteristica',
        'caracteristica_minima' => 'caracteristica',
        'habilidad'             => 'habilidad',
        'pericia'               => 'habilidad',
        'salvacion'             => 'caracteristica',
        'competencia'           => 'texto',
        'idioma'                => 'texto',
        'sentido'               => 'texto',
        'resistencia'           => 'texto',
        'recurso'               => 'texto',
        // Sube el total de un recurso que ya se tiene
        'recurso_extra'         => 'texto',
        'arte'                  => 'texto',
        'conjuro'               => 'texto',
        'velocidad_base'        => null,
        'velocidad'             => ['sin_armadura', 'sin_armadura_pesada'],
        'iniciativa'            => null,
        'ca'                    => ['con_armadura', 'sin_armadura', 'con_armadura_pesada', 'sin_coraza'],
        'ca_base'               => ['CON', 'WIS', 'CHA'],
        'pg_nivel'              => null,
        'ataque'                => ['cuerpo', 'distancia'],
        'dano'                  => ['cuerpo', 'distancia', 'una_mano'],
        'desarmado'             => null,
        // Con objetivo suma ese modificador (mínimo 1) en vez del valor: el aura del paladín
        'salvaciones'           => ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'],
        'conjuros'              => null,
        'media_competencia'     => null,
        'elige'                 => null,
    ];

    // Lo que se puede dejar elegir. "opcion" son alternativas con nombre, cada una con sus modificadores
    public const ELEGIBLES = ['caracteristica', 'habilidad', 'pericia', 'salvacion', 'competencia', 'idioma', 'opcion', 'conjuro', 'dote', 'arte'];

    // Competencias del manual de ejemplo en inglés
    private const COMPETENCIAS = [
        'light armor' => 'Armadura ligera', 'medium armor' => 'Armadura intermedia', 'heavy armor' => 'Armadura pesada',
        'shields' => 'Escudos', 'simple weapons' => 'Armas sencillas', 'martial weapons' => 'Armas marciales',
    ];

    private const HABILIDADES_INGLES = [
        'acrobatics' => 'acrobacias', 'arcana' => 'arcanos', 'athletics' => 'atletismo', 'deception' => 'engano',
        'history' => 'historia', 'performance' => 'interpretacion', 'intimidation' => 'intimidacion',
        'investigation' => 'investigacion', 'sleight of hand' => 'juego_de_manos', 'medicine' => 'medicina',
        'nature' => 'naturaleza', 'perception' => 'percepcion', 'insight' => 'perspicacia', 'persuasion' => 'persuasion',
        'religion' => 'religion', 'stealth' => 'sigilo', 'survival' => 'supervivencia', 'animal handling' => 'trato_animales',
    ];

    // Una competencia guardada solo con su nombre (tabla proeficiencies)
    public static function deCompetencia(string $nombre): array
    {
        $clave = mb_strtolower(trim($nombre));
        $habilidad = self::HABILIDADES_INGLES[$clave] ?? null;
        foreach (self::HABILIDADES as $id => [$etiqueta]) {
            if (mb_strtolower($etiqueta) === $clave) {
                $habilidad = $id;
            }
        }

        return $habilidad
            ? ['tipo' => 'habilidad', 'objetivo' => $habilidad]
            : ['tipo' => 'competencia', 'objetivo' => self::COMPETENCIAS[$clave] ?? $nombre];
    }

    public static function valor(array $modificador, int $nivel): int
    {
        if (!empty($modificador['por_nivel'])) {
            return $nivel * (int) ($modificador['valor'] ?? 1);
        }

        return (int) (isset($modificador['escala'])
            ? Dnd5e::escalon($modificador['escala'], $nivel)
            : $modificador['valor'] ?? 0);
    }

    /**
     * @return ?string el error, o null si la lista es correcta
     */
    public static function error(mixed $lista, bool $dentroDeOpcion = false): ?string
    {
        if (!is_array($lista) || !array_is_list($lista) || count($lista) > 60) {
            return 'Los modificadores tienen que ser una lista.';
        }
        foreach ($lista as $i => $m) {
            $n = $i + 1;
            $tipo = is_array($m) ? ($m['tipo'] ?? null) : null;
            if (!is_string($tipo) || !array_key_exists($tipo, self::TIPOS)) {
                return "El modificador $n no tiene un tipo válido.";
            }
            if ($tipo === 'elige') {
                $error = $dentroDeOpcion ? 'no puede ser otra elección' : self::errorEleccion($m);
            } else {
                $error = self::errorObjetivo($tipo, $m['objetivo'] ?? null) ?? self::errorNumeros($m);
            }
            if ($error) {
                return "El modificador $n $error.";
            }
        }

        return null;
    }

    private static function errorObjetivo(string $tipo, mixed $objetivo): ?string
    {
        // Una dote solo se puede elegir, no es un tipo
        $espera = self::TIPOS[$tipo] ?? ($tipo === 'dote' ? 'texto' : null);
        $correcto = match (true) {
            $espera === 'caracteristica' => is_string($objetivo) && isset(self::CARACTERISTICAS[$objetivo]),
            $espera === 'habilidad'      => is_string($objetivo) && isset(self::HABILIDADES[$objetivo]),
            $espera === 'texto'          => is_string($objetivo) && trim($objetivo) !== '' && mb_strlen($objetivo) <= 100,
            is_array($espera)            => $objetivo === null || $objetivo === '' || in_array($objetivo, $espera, true),
            default                      => $objetivo === null || $objetivo === '',
        };

        return $correcto ? null : 'tiene un objetivo que no vale para su tipo';
    }

    private static function errorNumeros(array $m): ?string
    {
        foreach (['valor', 'nivel'] as $campo) {
            if (isset($m[$campo]) && (!is_int($m[$campo]) || abs($m[$campo]) > 1000)) {
                return "tiene un $campo que no es un número entero";
            }
        }
        if (isset($m['escala'])) {
            if (!is_array($m['escala'])) {
                return 'tiene una escala incorrecta';
            }
            foreach ($m['escala'] as $nivel => $valor) {
                if (!is_int($nivel) || !is_int($valor)) {
                    return 'tiene una escala incorrecta';
                }
            }
        }

        return null;
    }

    private static function errorEleccion(array $m): ?string
    {
        $que = $m['que'] ?? null;
        $opciones = $m['opciones'] ?? [];
        if (!in_array($que, self::ELEGIBLES, true)) {
            return 'no dice qué se elige';
        }
        if ($que === 'conjuro' && !is_int($m['de']['nivel'] ?? null)) {
            return 'no dice entre qué conjuros se elige';
        }
        if (!is_int($m['cantidad'] ?? 1) || ($m['cantidad'] ?? 1) < 1 || ($m['cantidad'] ?? 1) > 10) {
            return 'tiene una cantidad incorrecta';
        }
        if (!is_array($opciones) || !array_is_list($opciones)) {
            return 'tiene unas opciones incorrectas';
        }
        // Sin opciones se elige entre todas; con texto libre o alternativas hay que decir cuáles
        if (!$opciones && in_array($que, ['opcion', 'competencia', 'dote', 'arte'], true)) {
            return 'necesita opciones';
        }
        foreach ($opciones as $opcion) {
            if ($que !== 'opcion') {
                if (self::errorObjetivo($que, $opcion)) {
                    return 'tiene una opción que no existe';
                }
                continue;
            }
            if (!is_array($opcion) || !is_string($opcion['nombre'] ?? null) || trim($opcion['nombre']) === '') {
                return 'tiene una opción sin nombre';
            }
            if (self::error($opcion['modificadores'] ?? [], true)) {
                return 'tiene una opción con modificadores incorrectos';
            }
        }

        return self::errorNumeros($m);
    }
}
