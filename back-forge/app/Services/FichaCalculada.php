<?php

namespace App\Services;

use App\Models\Character;
use App\Models\Clase;
use App\Models\Item;
use App\Models\Spell;
use App\Support\Dnd5e;
use App\Support\ManualDragonBall;
use App\Support\Modificadores;
use App\Support\TiradaDeConjuro;
use Illuminate\Support\Collection;

/**
 * ? Calcula todos los números de la ficha a partir de lo que tiene el personaje. No guarda nada.
 * ? Reúne los modificadores de cada origen (raza, clase, dotes, objetos...) y los aplica.
 */
class FichaCalculada
{
    private const PACTO = 'Espacios de pacto';

    private const IDIOMAS = [
        'Común', 'Enano', 'Élfico', 'Gigante', 'Gnomo', 'Goblin', 'Mediano', 'Orco',
        'Abisal', 'Celestial', 'Dracónico', 'Habla profunda', 'Infernal', 'Infracomún', 'Primordial', 'Silvano',
    ];

    /** @var array<array> modificadores ya resueltos, con "origen" */
    private array $mods = [];

    private array $elecciones = [];

    private array $caracteristicas = [];

    private int $competencia;

    // Lo propio de los personajes de Dragon Ball. En los demás es null y nada de esto cuenta
    public readonly ?PoderDeBatalla $poder;

    // Los suyos y, en Dragon Ball, los que le dan el origen, una dote o un arte
    public readonly Collection $spells;

    public readonly Collection $feats;

    // Al subir de nivel no cuentan los objetos: un cinturón de fuerza no sube los máximos ni los PG
    public function __construct(private Character $pj, private bool $conObjetos = true)
    {
        $pj->loadMissing(Character::FICHA);
        $this->competencia = Dnd5e::competencia($pj->level);
        $this->poder = $pj->esDragonBall() && app(ManualDragonBall::class)->datos('poder') ? new PoderDeBatalla($pj) : null;
        $this->spells = $this->poder?->conjuros ?? $pj->spells;
        $this->feats = $this->poder?->dotes ?? $pj->feats;
        $this->reune();
        $this->caracteristicas = $this->calculaCaracteristicas();
    }

    public function datos(): array
    {
        $habilidades = $this->habilidades();
        $ca = $this->ca();
        $conjuros = $this->conjuros();
        $grimorio = $this->grimorio($conjuros);

        $datos = [
            'competencia'     => $this->competencia,
            'caracteristicas' => $this->caracteristicas,
            'salvaciones'     => $this->salvaciones(),
            'habilidades'     => $habilidades,
            'percepcion_pasiva' => 10 + $habilidades['percepcion']['bono'],
            'iniciativa'      => $this->mod('DEX') + $this->suma('iniciativa')
                + ($this->de('media_competencia') ? intdiv($this->competencia, 2) : 0),
            'velocidad'       => $this->velocidad(),
            'ca'              => $ca,
            'hp_max'          => $this->hpMax(),
            'dados_golpe'     => $this->dadosDeGolpe(),
            'ataques'         => $this->ataques(),
            'conjuros'        => $conjuros,
            'hechizos'        => $this->hechizos($conjuros),
            'grimorio'        => $grimorio,
            'recursos'        => $this->recursos(),
            'competencias'    => $this->textos('competencia'),
            'idiomas'         => $this->textos('idioma'),
            'sentidos'        => $this->textos('sentido'),
            'resistencias'    => $this->textos('resistencia'),
            'carga'           => [
                'actual' => round($this->pj->items->sum(fn (Item $i) => ($i->weight ?? 0) * $i->pivot->quantity), 2),
                'maxima' => $this->caracteristicas['STR']['valor'] * 15,
            ],
            'elecciones'      => $this->elecciones,
        ];

        return $this->poder?->potencia($datos) ?? $datos;
    }

    public function mod(string $siglas): int
    {
        return $this->caracteristicas[$siglas]['mod'] ?? 0;
    }

    public function valor(string $siglas): int
    {
        return $this->caracteristicas[$siglas]['valor'] ?? 10;
    }

    // ? characters.hp_max es lo que suman los dados y la Constitución; lo que dan los rasgos por nivel va aparte
    public function hpMax(): int
    {
        return max(1, $this->pj->hp_max + $this->hpPorNivel() * $this->pj->level);
    }

    public function hpPorNivel(): int
    {
        return $this->suma('pg_nivel');
    }

    /** @return array<array{id: int, dado: int, total: int, gastados: int}> */
    public function dadosDeGolpe(): array
    {
        $gastados = $this->pj->dados_golpe_gastados ?? [];

        return $this->clases()->map(fn (Clase $c) => [
            'id'       => $c->id,
            'clase'    => $c->name,
            'dado'     => $c->hit_die,
            'total'    => (int) $c->pivot->level,
            'gastados' => min((int) ($gastados[$c->id] ?? 0), (int) $c->pivot->level),
        ])->values()->all();
    }

    public function eleccion(string $clave): ?array
    {
        return collect($this->elecciones)->firstWhere('clave', $clave);
    }

    // ---------- Reunir modificadores ----------

    private function clases(): Collection
    {
        return $this->pj->clases->sortBy('pivot.id')->values();
    }

    private function reune(): void
    {
        $pj = $this->pj;
        $nivel = (int) $pj->level;
        $grupos = [];

        // Las características y los PG de la raza y el trasfondo solo si no estaban ya sumados a mano
        $origen = fn (array $lista) => $pj->suma_origen ? $lista : array_values(array_filter(
            $lista,
            fn ($m) => !in_array($m['tipo'], ['caracteristica', 'pg_nivel'], true) && ($m['que'] ?? null) !== 'caracteristica'
        ));

        foreach (['raza' => $pj->race, 'subraza' => $pj->subrace, 'trasfondo' => $pj->background] as $tipo => $modelo) {
            if ($modelo) {
                $grupos[] = ["$tipo:{$modelo->id}", $modelo->name, $origen($modelo->modificadores ?? []), $nivel];
            }
        }

        foreach ($this->clases() as $i => $clase) {
            $propios = array_filter(
                $clase->modificadores ?? [],
                fn ($m) => $i === 0 ? empty($m['multiclase']) : empty($m['primera'])
            );
            $grupos[] = ["clase:{$clase->id}", $clase->name, $propios, (int) $clase->pivot->level];
            if ($subclase = $clase->subclaseElegida()) {
                $grupos[] = ["subclase:{$subclase->id}", $subclase->name, $subclase->modificadores ?? [], (int) $clase->pivot->level];
            }
            // Las competencias enlazadas a la clase solo las da entera la primera
            if ($i === 0) {
                $grupos[] = ["clase:{$clase->id}", $clase->name, $this->comoModificadores($clase->proeficiencies), $nivel];
            }
        }

        foreach ($pj->passives as $rasgo) {
            $grupos[] = ["rasgo:{$rasgo->id}", $rasgo->name, $rasgo->modificadores ?? [], $nivel];
        }
        foreach ($this->feats as $dote) {
            $grupos[] = ["dote:{$dote->id}", $dote->name, $dote->modificadores ?? [], $nivel];
        }
        $grupos = [...$grupos, ...($this->poder?->grupos() ?? [])];
        foreach ($pj->items as $objeto) {
            if ($this->conObjetos && $objeto->pivot->is_equipped && ($objeto->pivot->is_attuned || empty($objeto->datos['sintonizacion']))) {
                // Un objeto no deja nada por elegir
                $grupos[] = ["objeto:{$objeto->id}", $objeto->name, array_filter($objeto->modificadores ?? [], fn ($m) => $m['tipo'] !== 'elige'), $nivel];
            }
        }
        if ($pj->background) {
            $grupos[] = ["trasfondo:{$pj->background->id}", $pj->background->name, $this->comoModificadores($pj->background->proeficiencies), $nivel];
        }
        $grupos[] = ['personaje', 'Personaje', $this->comoModificadores($pj->proeficiencies), $nivel];

        $pendientes = [];
        foreach ($grupos as [$clave, $nombre, $lista, $nivelOrigen]) {
            foreach ($lista as $i => $m) {
                if (($m['nivel'] ?? 1) > $nivelOrigen) {
                    continue;
                }
                if ($m['tipo'] === 'elige') {
                    $pendientes[] = ["$clave:" . ($m['clave'] ?? $i), $nombre, $m, $nivelOrigen];
                } else {
                    $this->anade($m, $nombre, $nivelOrigen);
                }
            }
        }

        // La pericia depende de las habilidades que se tengan: va la última
        usort($pendientes, fn ($a, $b) => ($a[2]['que'] === 'pericia') <=> ($b[2]['que'] === 'pericia'));
        foreach ($pendientes as [$clave, $nombre, $m, $nivelOrigen]) {
            $this->resuelveEleccion($clave, $nombre, $m, $nivelOrigen);
        }
    }

    private function comoModificadores(iterable $competencias): array
    {
        return collect($competencias)->map(fn ($c) => Modificadores::deCompetencia($c->name))->values()->all();
    }

    private function anade(array $m, string $origen, int $nivel): void
    {
        $this->mods[] = [...$m, 'valor' => Modificadores::valor($m, $nivel), 'origen' => $origen];
    }

    private function resuelveEleccion(string $clave, string $origen, array $m, int $nivel): void
    {
        $que = $m['que'];
        $opciones = $this->opciones($m, $clave);
        $cantidad = min($m['cantidad'] ?? 1, count($opciones));
        $elegido = array_values(array_intersect(
            array_unique($this->pj->elecciones[$clave] ?? []),
            array_column($opciones, 'id')
        ));
        $elegido = array_slice($elegido, 0, $cantidad);

        foreach ($elegido as $id) {
            if ($que === 'opcion') {
                $opcion = collect($m['opciones'])->firstWhere('nombre', $id);
                foreach ($opcion['modificadores'] ?? [] as $interno) {
                    $this->anade($interno, $id, $nivel);
                }
            } else {
                $this->anade(['tipo' => $que, 'objetivo' => $id, 'valor' => $m['valor'] ?? 1, 'sube_maximo' => $m['sube_maximo'] ?? false], $origen, $nivel);
            }
        }

        $this->elecciones[] = [
            'clave'      => $clave,
            'origen'     => $origen,
            'titulo'     => $m['titulo'] ?? 'Elección',
            'que'        => $que,
            'cantidad'   => $cantidad,
            'valor'      => $que === 'caracteristica' ? ($m['valor'] ?? 1) : null,
            'opciones'   => $opciones,
            'elegido'    => $elegido,
            'pendientes' => $cantidad - count($elegido),
        ];
    }

    private function opciones(array $m, string $clave): array
    {
        $lista = $m['opciones'] ?? [];
        $que = $m['que'];
        if ($que === 'opcion') {
            return array_map(fn ($o) => ['id' => $o['nombre'], 'nombre' => $o['nombre'], 'descripcion' => $o['descripcion'] ?? ''], $lista);
        }
        if ($que === 'habilidad' || $que === 'pericia') {
            $claves = $lista ?: array_keys(Modificadores::HABILIDADES);
            if ($que === 'pericia') {
                $claves = array_values(array_intersect($claves, array_column($this->de('habilidad'), 'objetivo')));
            }

            return array_map(fn ($id) => ['id' => $id, 'nombre' => Modificadores::HABILIDADES[$id][0]], $claves);
        }
        if ($que === 'caracteristica' || $que === 'salvacion') {
            // distinta: la clave de otra elección del mismo origen que no se puede repetir
            $ya = isset($m['distinta']) ? $this->pj->elecciones[preg_replace('/[^:]+$/', $m['distinta'], $clave)] ?? [] : [];

            return array_map(
                fn ($id) => ['id' => $id, 'nombre' => Modificadores::CARACTERISTICAS[$id]],
                array_values(array_diff($lista ?: array_keys(Modificadores::CARACTERISTICAS), $ya))
            );
        }
        if ($que === 'conjuro') {
            $lista = app(ManualDragonBall::class)->conjurosDe($m['de'])->pluck('name')->all();
        }
        if ($que === 'idioma') {
            $todos = $this->poder ? app(ManualDragonBall::class)->datos('idiomas') : self::IDIOMAS;
            $lista = $lista ?: array_values(array_diff($todos, $this->nativos()));
        }

        return array_map(fn ($texto) => ['id' => $texto, 'nombre' => $texto], $lista);
    }

    // Idiomas que ya da la raza, que no tiene sentido volver a elegir
    private function nativos(): array
    {
        return collect([...($this->pj->race?->modificadores ?? []), ...($this->pj->subrace?->modificadores ?? [])])
            ->where('tipo', 'idioma')->pluck('objetivo')->all();
    }

    private function de(string $tipo): array
    {
        return array_values(array_filter($this->mods, fn ($m) => $m['tipo'] === $tipo));
    }

    private function suma(string $tipo): int
    {
        return array_sum(array_column($this->de($tipo), 'valor'));
    }

    private function textos(string $tipo): array
    {
        return array_values(array_unique(array_column($this->de($tipo), 'objetivo')));
    }

    // ---------- Números ----------

    private function calculaCaracteristicas(): array
    {
        $resultado = [];
        // Si otro manual añade una característica con las mismas siglas manda la primera
        $guardadas = $this->pj->stats->sortBy('id')->groupBy(fn ($s) => Dnd5e::siglas($s->name))->map->first();

        foreach (Modificadores::CARACTERISTICAS as $siglas => $nombre) {
            $stat = $guardadas[$siglas] ?? null;
            $base = (int) ($stat?->pivot->value ?? 10);
            $propios = array_filter($this->de('caracteristica'), fn ($m) => $m['objetivo'] === $siglas);
            $maximo = Dnd5e::CARACTERISTICA_MAXIMA + array_sum(array_column(array_filter($propios, fn ($m) => !empty($m['sube_maximo'])), 'valor'));
            // Los bonos no pasan de 20, pero no recortan un valor que ya fuera mayor
            $valor = max($base, min($maximo, $base + array_sum(array_column($propios, 'valor'))));
            foreach ($this->de('caracteristica_minima') as $m) {
                if ($m['objetivo'] === $siglas) {
                    $valor = max($valor, $m['valor']);
                }
            }
            $resultado[$siglas] = [
                'id' => $stat?->id, 'nombre' => $nombre, 'base' => $base, 'valor' => $valor, 'mod' => Dnd5e::modificador($valor),
            ];
        }

        return $resultado;
    }

    private function salvaciones(): array
    {
        $con = array_column($this->de('salvacion'), 'objetivo');
        $extra = array_sum(array_map(
            fn ($m) => empty($m['objetivo']) ? $m['valor'] : max(1, $this->mod($m['objetivo'])),
            $this->de('salvaciones')
        ));
        $resultado = [];
        foreach (Modificadores::CARACTERISTICAS as $siglas => $nombre) {
            $competente = in_array($siglas, $con, true);
            $resultado[$siglas] = [
                'nombre'     => $nombre,
                'competente' => $competente,
                'bono'       => $this->mod($siglas) + ($competente ? $this->competencia : 0) + $extra,
            ];
        }

        return $resultado;
    }

    private function habilidades(): array
    {
        $con = array_column($this->de('habilidad'), 'objetivo');
        $pericia = array_column($this->de('pericia'), 'objetivo');
        $media = $this->de('media_competencia') ? intdiv($this->competencia, 2) : 0;

        $resultado = [];
        foreach (Modificadores::HABILIDADES as $id => [$nombre, $siglas]) {
            $grado = in_array($id, $pericia, true) ? 2 : (in_array($id, $con, true) ? 1 : 0);
            $resultado[$id] = [
                'nombre'         => $nombre,
                'caracteristica' => $siglas,
                'grado'          => $grado,
                'bono'           => $this->mod($siglas) + ($grado ? $grado * $this->competencia : $media),
            ];
        }

        return $resultado;
    }

    private function equipados(string $clave): Collection
    {
        return $this->pj->items->filter(fn (Item $i) => $i->pivot->is_equipped && !empty($i->datos[$clave]))->values();
    }

    private function armadura(): ?Item
    {
        return $this->equipados('armadura')->firstWhere(fn (Item $i) => $i->datos['armadura'] !== 'escudo');
    }

    private function velocidad(): int
    {
        $base = max([0, ...array_column($this->de('velocidad_base'), 'valor')]) ?: 30;
        $armadura = $this->armadura();
        foreach ($this->de('velocidad') as $m) {
            $vale = match ($m['objetivo'] ?? null) {
                'sin_armadura'        => !$armadura,
                'sin_armadura_pesada' => $armadura?->datos['armadura'] !== 'pesada',
                default               => true,
            };
            $base += $vale ? $m['valor'] : 0;
        }

        return max(0, $base);
    }

    private function ca(): array
    {
        $armadura = $this->armadura();
        $escudo = $this->equipados('armadura')->firstWhere(fn (Item $i) => $i->datos['armadura'] === 'escudo');
        $des = $this->mod('DEX');
        $desglose = [];

        if ($armadura) {
            $tipo = $armadura->datos['armadura'];
            $desglose[] = [$armadura->name, (int) $armadura->datos['ca']];
            if ($tipo !== 'pesada') {
                $desglose[] = ['Destreza', $tipo === 'intermedia' ? min(2, $des) : $des];
            }
            if (!empty($armadura->datos['bono'])) {
                $desglose[] = ['Mejora mágica', (int) $armadura->datos['bono']];
            }
        } else {
            $mejor = [['Sin armadura', 10], ['Destreza', $des]];
            foreach ($this->de('ca_base') as $m) {
                if ($escudo && !empty($m['sin_escudo'])) {
                    continue;
                }
                $variante = [[$m['origen'], $m['valor'] ?: 10]];
                foreach (array_filter([$m['objetivo'] ?? null, $m['objetivo2'] ?? null]) as $siglas) {
                    $variante[] = [Modificadores::CARACTERISTICAS[$siglas], $this->mod($siglas)];
                }
                if (empty($m['sin_destreza'])) {
                    $variante[] = ['Destreza', $des];
                }
                if (array_sum(array_column($variante, 1)) > array_sum(array_column($mejor, 1))) {
                    $mejor = $variante;
                }
            }
            $desglose = $mejor;
        }

        if ($escudo) {
            $desglose[] = [$escudo->name, (int) $escudo->datos['ca'] + (int) ($escudo->datos['bono'] ?? 0)];
        }
        foreach ($this->de('ca') as $m) {
            $vale = match ($m['objetivo'] ?? null) {
                'con_armadura' => (bool) $armadura,
                'sin_armadura' => !$armadura && !$escudo,
                'con_armadura_pesada' => $armadura?->datos['armadura'] === 'pesada',
                'sin_coraza'   => !$armadura,
                default        => true,
            };
            if ($vale) {
                $desglose[] = [$m['origen'], empty($m['mitad_de']) ? $m['valor'] : max(1, intdiv($this->mod($m['mitad_de']), 2))];
            }
        }

        $calculada = array_sum(array_column($desglose, 1));

        return [
            'total'     => $this->pj->ac_manual ?? $calculada,
            'calculada' => $calculada,
            'manual'    => $this->pj->ac_manual !== null,
            'desglose'  => array_map(fn ($d) => ['nombre' => $d[0], 'valor' => $d[1]], $desglose),
            // Llevar una armadura sin competencia da desventaja y no deja lanzar conjuros
            'sin_competencia' => collect([$armadura, $escudo])->filter()
                ->reject(fn (Item $i) => $this->competenteCon($i->datos['armadura'] === 'escudo' ? 'Escudos' : 'Armadura ' . $i->datos['armadura']))
                ->pluck('name')->values()->all(),
            'desventaja_sigilo' => !empty($armadura?->datos['desventaja_sigilo']),
        ];
    }

    private function competenteCon(string ...$nombres): bool
    {
        $mias = array_map('mb_strtolower', $this->textos('competencia'));

        return (bool) array_intersect(array_map('mb_strtolower', $nombres), $mias);
    }

    private function ataques(): array
    {
        // Todas las que lleva: cambiar de arma es gratis. Las equipadas van primero
        $armas = $this->pj->items->filter(fn (Item $i) => !empty($i->datos['dano']))
            ->sortByDesc(fn (Item $i) => (int) $i->pivot->is_equipped)->values();
        $enMano = $this->equipados('dano');
        $ataques = $armas->map(function (Item $arma) use ($enMano) {
            $d = $arma->datos;
            $propiedades = $d['propiedades'] ?? [];
            $distancia = !empty($d['distancia']);
            $sutil = in_array('Sutil', $propiedades, true);
            $mod = match (true) {
                $sutil     => max($this->mod('STR'), $this->mod('DEX')),
                $distancia => $this->mod('DEX'),
                default    => $this->mod('STR'),
            };
            $competente = $this->competenteCon($arma->name, $d['base'] ?? $arma->name, 'Armas ' . ($d['categoria'] ?? 'sencillas'));
            $unaMano = !$distancia && !in_array('A dos manos', $propiedades, true) && $enMano->where('id', '!=', $arma->id)->isEmpty();
            $vale = fn ($m) => match ($m['objetivo'] ?? null) {
                'cuerpo'    => !$distancia,
                'distancia' => $distancia,
                'una_mano'  => $unaMano,
                default     => true,
            };
            $extra = fn (string $tipo) => array_sum(array_column(array_filter($this->de($tipo), $vale), 'valor'));
            $bono = (int) ($d['bono'] ?? 0);
            $dano = $mod + $bono + $extra('dano');

            return [
                'nombre'      => $arma->name,
                'ataque'      => $mod + $bono + ($competente ? $this->competencia : 0) + $extra('ataque'),
                'dano'        => $d['dano'],
                'dano_versatil' => $d['versatil'] ?? null,
                'dano_bono'   => $dano,
                'tipo'        => $d['tipo_dano'] ?? '',
                'alcance'     => $d['alcance'] ?? null,
                'propiedades' => $propiedades,
                'competente'  => $competente,
                'equipada'    => (bool) $arma->pivot->is_equipped,
            ];
        })->all();

        // Con artes marciales el golpe usa un dado y puede ir con Destreza, o con la característica que diga el rasgo
        $golpes = $this->de('desarmado');
        $dado = max([0, ...array_column($golpes, 'valor')]);
        $mod = max([$this->mod('STR'), ...array_map(fn ($m) => $this->mod($m['caracteristica'] ?? 'DEX'), $golpes)]);
        $ataques[] = [
            'nombre' => 'Golpe sin armas', 'ataque' => $mod + $this->competencia,
            'dano' => $dado ? "1d$dado" : '1', 'dano_versatil' => null, 'dano_bono' => $mod,
            'tipo' => 'contundente', 'alcance' => null, 'propiedades' => [], 'competente' => true, 'equipada' => true,
        ];

        return $ataques;
    }

    private function conjuros(): array
    {
        $resultado = [];
        foreach ($this->clases() as $clase) {
            $subclase = $clase->subclaseElegida();
            $tipo = $clase->tipoLanzador($subclase);
            if (!$tipo) {
                continue;
            }
            $porSubclase = !$clase->tipoLanzador(null);
            $reglas = $porSubclase ? $subclase->progression : $clase->reglas();
            $siglas = Dnd5e::siglas($reglas['ability'] ?? $clase->spellcasting_ability ?? 'INT');
            $nivel = (int) $clase->pivot->level;
            $modo = $reglas['spell_mode'] ?? 'prepared';
            $prepara = $modo !== 'known';
            $tabla = fn (string $cual) => isset($reglas[$cual]) ? (int) Dnd5e::escalon($reglas[$cual], $nivel) : null;
            $bono = $this->competencia + $this->mod($siglas) + $this->suma('conjuros');

            $resultado[] = [
                'clase_id'       => $clase->id,
                'subclase_id'    => $subclase?->id,
                // De qué clase es la lista de conjuros: una subclase puede usar la de otra
                'lista_id'       => $porSubclase ? ($reglas['spell_list'] ?? $clase->id) : $clase->id,
                'clase'          => $porSubclase ? $subclase->name : $clase->name,
                'caracteristica' => $siglas,
                'cd'             => 8 + $bono,
                'ataque'         => $bono,
                'modo'           => $modo,
                'nivel_maximo'   => Dnd5e::nivelMaximoDeConjuro($tipo, $nivel),
                'prepara'        => $prepara,
                // Lo que lleva de cada cosa lo cuenta grimorio(). Un máximo null es "sin límite"
                'preparados'     => 0,
                'max_preparados' => $prepara ? Dnd5e::preparados($tipo, $nivel, $this->mod($siglas)) : null,
                'conocidos'      => 0,
                'max_conocidos'  => $prepara ? null : $tabla('spells'),
                'trucos'         => 0,
                'max_trucos'     => $tabla('cantrips'),
            ];
        }

        return $resultado;
    }

    /**
     * ? Con qué clase va cada conjuro y si se puede lanzar ya. Cada clase tiene su propio límite, así que aquí se cuentan.
     * ? tipo: truco, conocido, preparable, siempre (los da la subclase y no cuentan) o aparte (de un rasgo, una dote
     * ? o un objeto: no está en la lista de ninguna de sus clases y tampoco cuenta).
     *
     * @return array<array{id: int, clase_id: ?int, tipo: string, listo: bool}>
     */
    private function grimorio(array &$lanzadores): array
    {
        $candidatas = function (Spell $s) use ($lanzadores) {
            $suyas = array_filter($lanzadores, fn ($l) => $this->esDeSuLista($s, $l));

            // Cada clase prepara conjuros de los niveles que alcanza ella sola
            return array_keys(array_filter($suyas, fn ($l) => (int) $s->level <= $l['nivel_maximo']) ?: $suyas);
        };
        // Los que solo pueden ir con una clase se colocan antes; el resto, donde quede sitio
        $conjuros = $this->spells->toBase()->map(fn (Spell $s) => [$s, $candidatas($s)])
            ->sortBy(fn ($par) => [count($par[1]), $par[0]->id])->values();

        $resultado = [];
        foreach ($conjuros as [$s, $claves]) {
            $preparado = (bool) $s->pivot->is_prepared;
            $con = fn (?int $i, string $tipo, bool $listo = true) => [
                'id' => $s->id, 'clase_id' => $i === null ? null : $lanzadores[$i]['clase_id'], 'tipo' => $tipo, 'listo' => $listo,
            ];
            // La clase a la que más sitio le queda para esto
            $conSitio = fn (array $entre, string $que) => collect($entre)
                ->sortByDesc(fn ($i) => ($lanzadores[$i]["max_$que"] ?? PHP_INT_MAX) - $lanzadores[$i][$que])->first();

            // Los que da un origen, una dote... no gastan sitio de ninguna clase
            if (!$claves || $this->poder?->loDan($s)) {
                $resultado[] = $con(null, (int) $s->level === 0 ? 'truco' : 'aparte');
                continue;
            }
            if ((int) $s->level === 0) {
                $i = $conSitio($claves, 'trucos');
                $lanzadores[$i]['trucos']++;
                $resultado[] = $con($i, 'truco');
                continue;
            }
            $siempre = collect($claves)->first(fn ($i) => $this->esSiemprePreparado($s, $lanzadores[$i]));
            if ($siempre !== null) {
                $resultado[] = $con($siempre, 'siempre');
                continue;
            }
            $preparan = array_filter($claves, fn ($i) => $lanzadores[$i]['prepara']);
            $conoce = $conSitio(array_diff($claves, $preparan), 'conocidos');
            $lleno = $conoce !== null && $lanzadores[$conoce]['max_conocidos'] !== null
                && $lanzadores[$conoce]['conocidos'] >= $lanzadores[$conoce]['max_conocidos'];
            if ($conoce !== null && (!$preparan || !$lleno)) {
                $lanzadores[$conoce]['conocidos']++;
                $resultado[] = $con($conoce, 'conocido');
                continue;
            }
            $i = $conSitio($preparan, 'preparados');
            $lanzadores[$i]['preparados'] += $preparado ? 1 : 0;
            $resultado[] = $con($i, 'preparable', $preparado);
        }

        return $resultado;
    }

    private function esDeSuLista(Spell $s, array $lanzador): bool
    {
        return $s->classes->contains('id', $lanzador['lista_id'])
            || ($lanzador['subclase_id'] && $s->subclasses->contains('id', $lanzador['subclase_id']));
    }

    // Los de dominio o de juramento. En las demás clases los de la subclase solo amplían la lista
    private function esSiemprePreparado(Spell $s, array $lanzador): bool
    {
        return $lanzador['modo'] === 'prepared' && $lanzador['subclase_id'] && $s->subclasses->contains('id', $lanzador['subclase_id']);
    }

    /**
     * ? Lo que se tira con cada conjuro que tenga ataque, salvación o dados. Sale del editor (Spell::$casts) y de los
     * ? números de la clase con la que lo lanza.
     */
    private function hechizos(array $lanzadores): array
    {
        $espacios = array_keys($this->pj->espaciosDeConjuro());
        foreach ($this->clases() as $clase) {
            if ($clase->tipoLanzador($clase->subclaseElegida()) === 'pact') {
                $espacios[] = Dnd5e::pacto((int) $clase->pivot->level)['nivel'];
            }
        }
        $espacios = array_values(array_unique($espacios));
        sort($espacios);

        return $this->spells->toBase()->filter(fn (Spell $s) => array_filter($s->datos ?? []))->map(function (Spell $s) use ($lanzadores, $espacios) {
            $datos = $s->datos;
            $nivel = (int) $s->level;
            $lanza = $this->lanzadorDe($s, $lanzadores);
            $niveles = $nivel ? array_values(array_filter($espacios, fn ($e) => $e >= $nivel)) : [];
            $salvacion = $datos['salvacion'] ?? null;

            return [
                'id'             => $s->id,
                'clase'          => $lanza['clase'],
                'caracteristica' => $lanza['caracteristica'],
                'ataque'         => $datos['ataque'] ?? null,
                'bono'           => empty($datos['ataque']) ? null : $lanza['ataque'],
                'salvacion'      => $salvacion ? Modificadores::CARACTERISTICAS[$salvacion] : null,
                'cd'             => $salvacion ? $lanza['cd'] : null,
                'mitad'          => !empty($datos['mitad']),
                'tipo_dano'      => $datos['tipo_dano'] ?? null,
                'tipo_dano2'     => $datos['tipo_dano2'] ?? null,
                'opciones'       => TiradaDeConjuro::opciones($datos, $nivel, $niveles ?: [$nivel], (int) $this->pj->level, $this->mod($lanza['caracteristica'])),
            ];
        })->values()->all();
    }

    // La clase que lo tiene en su lista; si son varias o ninguna, la de mejor bono
    private function lanzadorDe(Spell $s, array $lanzadores): array
    {
        $propios = array_filter($lanzadores, fn ($l) => $this->esDeSuLista($s, $l));
        $mejor = collect($propios ?: $lanzadores)->sortByDesc('ataque')->first();
        if ($mejor && !$this->poder?->loDan($s)) {
            return $mejor;
        }

        // Sin clase lanzadora (lo da un rasgo o un objeto): la que diga ese rasgo o su mejor característica mental
        $siglas = $this->poder?->caracteristicaDe($s) ?? collect(['INT', 'WIS', 'CHA'])->sortByDesc(fn ($c) => $this->mod($c))->first();
        $bono = $this->competencia + $this->mod($siglas) + $this->suma('conjuros');

        return ['clase' => null, 'caracteristica' => $siglas, 'cd' => 8 + $bono, 'ataque' => $bono];
    }

    private function recursos(): array
    {
        $gastados = $this->pj->recursos_gastados ?? [];
        $recursos = [];
        foreach ($this->clases() as $clase) {
            if ($clase->tipoLanzador($clase->subclaseElegida()) === 'pact') {
                $pacto = Dnd5e::pacto((int) $clase->pivot->level);
                $recursos[self::PACTO] = [
                    'nombre'        => self::PACTO,
                    'total'         => $pacto['total'],
                    'gastados'      => min((int) ($gastados[self::PACTO] ?? 0), $pacto['total']),
                    'recupera'      => 'corto',
                    'nivel_conjuro' => $pacto['nivel'],
                ];
            }
        }
        foreach ($this->de('recurso') as $m) {
            $total = $m['valor'] + (isset($m['caracteristica']) ? $this->mod($m['caracteristica']) : 0);
            $recursos[$m['objetivo']] = [
                'nombre'   => $m['objetivo'],
                'total'    => max(1, $total),
                'gastados' => min((int) ($gastados[$m['objetivo']] ?? 0), max(1, $total)),
                'recupera' => $m['recupera'] ?? 'largo',
            ];
        }

        foreach ($this->de('recurso_extra') as $m) {
            if ($r = $recursos[$m['objetivo']] ?? null) {
                $recursos[$m['objetivo']]['total'] = $r['total'] + $m['valor'];
                $recursos[$m['objetivo']]['gastados'] = min((int) ($gastados[$m['objetivo']] ?? 0), $r['total'] + $m['valor']);
            }
        }
        foreach ($this->poder?->gratis() ?? [] as $r) {
            $recursos[$r['nombre']] = [...$r, 'total' => 1, 'gastados' => min((int) ($gastados[$r['nombre']] ?? 0), 1)];
        }

        return array_values($recursos);
    }
}
