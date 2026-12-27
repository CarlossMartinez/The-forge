<?php

namespace App\Services;

use App\Models\Character;
use App\Models\Spell;
use App\Support\Dnd5e;
use App\Support\ManualDragonBall;
use Illuminate\Database\Eloquent\Relations\Pivot;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * ? Lo que solo tienen los personajes de Dragon Ball: Puntos de Batalla (PB), artes, transformaciones, y los conjuros y
 * ? dotes que da un origen. Es la misma lógica que the-forge/movil/src/reglas/poder.js.
 *
 * ? characters.poder: pb, los de entrenamiento · artes, rangos de más o de menos sobre los del nivel · alma, conjuros del
 * ? arte de Alma · aprendidas [{id, nivel}], hasta qué clase domina · activas [{id, nivel, pb}] · usadas, las que no se
 * ? repiten hasta un descanso largo · nivel_manual, nivel de poder puesto a mano o null si se calcula.
 */
class PoderDeBatalla
{
    public const VACIO = [
        'pb' => 1, 'gastados' => 0, 'artes' => [], 'alma' => [], 'aprendidas' => [], 'activas' => [], 'usadas' => [], 'nivel_manual' => null,
    ];

    private const PB_MAXIMO = 999;

    private ManualDragonBall $manual;

    private array $poder;

    private array $artes = [];

    private int $extra;

    private int $maximo;

    /** @var Collection<int, array> transformaciones en las que está, cada una con su nivel y los PB que ha gastado */
    private Collection $activas;

    // Las suyas y la que da el origen
    public readonly Collection $dotes;

    // Los suyos y los que le dan el origen, la clase, una dote o el arte de Alma
    public readonly Collection $conjuros;

    /** @var array<int, ?string> conjuros que le dan: id => característica con la que se lanzan */
    private array $dados = [];

    /** @var array<int, string> conjuros que lanza una vez sin gastar espacio: id => descanso con el que lo recupera */
    private array $gratis = [];

    public function __construct(private Character $pj)
    {
        $this->manual = app(ManualDragonBall::class);
        $transformaciones = $this->manual->transformaciones();
        $this->poder = [...self::VACIO, ...($pj->poder ?? [])];
        // Lo que ya no esté en el manual se salta
        foreach (['aprendidas', 'activas'] as $clave) {
            $this->poder[$clave] = array_values(array_filter($this->poder[$clave], fn ($t) => $transformaciones->has($t['id'])));
        }
        $this->poder['alma'] = array_values(array_filter($this->poder['alma'], fn ($id) => $this->manual->conjuros()->has($id)));

        $dotes = [];
        $deOrigen = [];
        foreach ($this->origenes() as [$clave, $lista]) {
            foreach ($lista as $m) {
                if (($m['que'] ?? null) === 'dote') {
                    $dotes = [...$dotes, ...$this->elegido($clave, $m, $m['opciones'])];
                } elseif ($m['tipo'] === 'arte') {
                    $deOrigen[] = $m['objetivo'];
                } elseif (($m['que'] ?? null) === 'arte') {
                    $deOrigen = [...$deOrigen, ...$this->elegido($clave, $m, $m['opciones'])];
                }
            }
        }
        $this->dotes = $pj->feats->toBase()->concat($this->manual->dotes($dotes))->unique('id')->values();

        $this->calculaArtes($deOrigen);
        $this->activas = collect($this->poder['activas'])->map(fn ($a) => [...$transformaciones[$a['id']], ...$a]);
        $this->conjuros = $this->conLosQueLeDan();
    }

    public function loDan(Spell $s): bool
    {
        return array_key_exists($s->id, $this->dados);
    }

    public function caracteristicaDe(Spell $s): ?string
    {
        return $this->dados[$s->id] ?? null;
    }

    /**
     * @return array<array{nombre: string, recupera: string}> un uso por descanso de cada conjuro que lanza sin espacio
     */
    public function gratis(): array
    {
        return $this->conjuros->filter(fn (Spell $s) => isset($this->gratis[$s->id]))
            ->map(fn (Spell $s) => ['nombre' => "Gratis: {$s->name}", 'recupera' => $this->gratis[$s->id]])->values()->all();
    }

    // Los modificadores que añade, como los grupos de FichaCalculada
    public function grupos(): array
    {
        $nivel = (int) $this->pj->level;
        $dan = fn (string $nombre, array $extra = []) => ['tipo' => 'conjuro', 'objetivo' => $nombre, ...$extra];
        $rasgos = collect($this->manual->datos('poder')['umbrales'])->where('pb', '<=', $this->maximo)
            ->map(fn ($r) => ["poder:{$r['pb']}", $r['name'], [...($r['modificadores'] ?? []), ...array_map($dan, $r['conjuros'] ?? [])], $nivel]);
        $alma = array_map(
            fn ($id) => $dan($this->manual->conjuros()[$id]->name, ['recupera' => 'largo']),
            array_slice($this->poder['alma'], 0, $this->maximoDeAlma())
        );
        $activas = $this->activas->map(fn ($t) => ["transformacion:{$t['id']}", $t['name'], collect($this->clasesHasta($t, $t['nivel']))->flatMap(fn ($c) => $c['modificadores'] ?? [])->all(), $nivel]);

        return [...$rasgos, ['poder:alma', 'Arte de Alma', $alma, $nivel], ...$activas];
    }

    /**
     * ? Con cada Class-Up activa, +1 a las pruebas de las características potenciadas. Cambia los números de la ficha.
     */
    public function potencia(array $ficha): array
    {
        $extra = fn (string $siglas) => $this->activas->filter(fn ($t) => in_array($siglas, $t['potencia'], true))
            ->sum(fn ($t) => count($this->clasesHasta($t, $t['nivel'])));
        foreach ($ficha['caracteristicas'] as $siglas => $c) {
            if ($extra($siglas)) {
                $ficha['caracteristicas'][$siglas]['prueba'] = $c['mod'] + $extra($siglas);
            }
        }
        foreach ($ficha['habilidades'] as $id => $h) {
            $ficha['habilidades'][$id]['bono'] += $extra($h['caracteristica']);
        }
        $ficha['iniciativa'] += $extra('DEX');
        $ficha['percepcion_pasiva'] += $extra('WIS');

        return $ficha;
    }

    // Lo que pinta la pestaña de poder
    public function datos(): array
    {
        $manual = $this->manual->datos('poder');
        $multiplicador = $this->activas->reduce(function (int $total, array $t) {
            $c = collect($t['clases'])->firstWhere('nivel', $t['nivel']);

            return $total * $c['multiplicador'] * (is_array($c['pb']) ? $t['pb'] : 1);
        }, 1);

        return [
            ...$this->poder,
            'extra'          => $this->extra,
            'maximo'         => $this->maximo,
            'gastados'       => $this->maximo - $this->quedan(),
            'quedan'         => $this->quedan(),
            'multiplicador'  => $multiplicador,
            'nivel_de_poder' => $this->poder['nivel_manual'] ?? 10 * $this->pj->hp_current * $this->pj->level * $this->maximo * $multiplicador,
            'vuelo'          => Dnd5e::escalon([10 => 10, 25 => 20, 50 => 30], $this->maximo),
            'detectar'       => 120 + 10 * $this->caras('Foco'),
            'artes'          => array_values($this->artes),
            'rasgos'         => array_map(fn ($u) => [...$u, 'tiene' => $this->maximo >= $u['pb']], $manual['umbrales']),
            'activas'        => $this->activas->values()->all(),
            'alma'           => array_map(fn ($id) => $this->manual->conjuros()[$id]->only('id', 'name', 'level'), $this->poder['alma']),
            // Cuántos conjuros da el arte de Alma y hasta qué nivel, como un lanzador de su nivel
            'max_alma'       => $this->maximoDeAlma(),
            'nivel_alma'     => $this->nivelDeAlma(),
            'transformaciones' => $this->manual->transformaciones()->filter(fn ($t) => $this->esSuya($t))->map(fn ($t) => [
                ...$t,
                'dominada' => $this->dominada($t),
                'fija'     => $this->conocidaDeOrigen($t),
                'usada'    => in_array($t['id'], $this->poder['usadas'], true),
                'activa'   => $this->activas->firstWhere('id', $t['id'])['nivel'] ?? 0,
                'cd'       => 8 + Dnd5e::competencia((int) $this->pj->level) + intdiv($this->caras($t['arte']), 2),
            ])->values()->all(),
            'reglas' => $manual['reglas'],
        ];
    }

    // ---------- Cuentas ----------

    private function calculaArtes(array $deOrigen): void
    {
        ['rangos' => $rangos, 'artes' => $artes] = $this->manual->datos('poder');
        $ultimo = count($rangos) - 1;
        foreach ($artes as $a) {
            $rango = intdiv((int) $this->pj->level - 1, 4) + (in_array($a['name'], $deOrigen, true) ? 1 : 0) + ($this->poder['artes'][$a['name']] ?? 0);
            $rango = min($ultimo, max(0, $rango));
            [$letra, $caras] = $rangos[$rango];
            $this->artes[$a['name']] = [...$a, 'rango' => $letra, 'caras' => $caras, 'sube' => $rango < $ultimo, 'baja' => $rango > 0];
        }
        $this->extra = intdiv($this->caras('Energía'), 2);
        $this->maximo = $this->poder['pb'] + $this->extra;
    }

    private function caras(string $arte): int
    {
        return $this->artes[$arte]['caras'];
    }

    private function quedan(): int
    {
        return max(0, $this->maximo - $this->poder['gastados']);
    }

    private function maximoDeAlma(): int
    {
        return intdiv($this->caras('Alma'), 2);
    }

    private function nivelDeAlma(): int
    {
        return min(9, intdiv((int) $this->pj->level + 1, 2));
    }

    private function clasesHasta(array $t, int $nivel): array
    {
        return array_values(array_filter($t['clases'], fn ($c) => $c['nivel'] <= $nivel));
    }

    private function esSuya(array $t): bool
    {
        return empty($t['para']) || array_intersect($t['para'], [$this->pj->race?->name, $this->pj->subrace?->name]);
    }

    private function conocidaDeOrigen(array $t): int
    {
        return !empty($t['automatica']) && $this->pj->level >= $t['automatica'] ? $t['clases'][0]['nivel'] : 0;
    }

    // Hasta qué clase la domina
    private function dominada(array $t): int
    {
        return max($this->conocidaDeOrigen($t), collect($this->poder['aprendidas'])->firstWhere('id', $t['id'])['nivel'] ?? 0);
    }

    // ---------- Lo que dan los modificadores ----------

    private function origenes(): array
    {
        return collect(['raza' => $this->pj->race, 'subraza' => $this->pj->subrace])->filter()
            ->map(fn ($o, $tipo) => ["$tipo:{$o->id}", $o->modificadores ?? [], (int) $this->pj->level])->values()->all();
    }

    private function elegido(string $clave, array $m, array $opciones): array
    {
        $elegido = array_unique($this->pj->elecciones["$clave:" . ($m['clave'] ?? '')] ?? []);

        return array_slice(array_values(array_intersect($elegido, $opciones)), 0, $m['cantidad'] ?? 1);
    }

    private function conLosQueLeDan(): Collection
    {
        $grupos = $this->origenes();
        foreach ($this->pj->clases as $clase) {
            $nivel = (int) $clase->pivot->level;
            $grupos[] = ["clase:{$clase->id}", $clase->modificadores ?? [], $nivel];
            if ($subclase = $clase->subclaseElegida()) {
                $grupos[] = ["subclase:{$subclase->id}", $subclase->modificadores ?? [], $nivel];
            }
        }
        foreach ($this->dotes as $dote) {
            $grupos[] = ["dote:{$dote->id}", $dote->modificadores ?? [], (int) $this->pj->level];
        }
        foreach ($this->grupos() as [$clave, , $lista, $nivel]) {
            $grupos[] = [$clave, $lista, $nivel];
        }

        $conjuros = $this->pj->spells->toBase()->keyBy('id');
        $porNombre = $this->manual->conjuros()->keyBy('name');
        foreach ($grupos as [$clave, $lista, $nivel]) {
            foreach ($lista as $m) {
                if (($m['nivel'] ?? 1) > $nivel) {
                    continue;
                }
                $nombres = match (true) {
                    $m['tipo'] === 'conjuro'           => [$m['objetivo']],
                    ($m['que'] ?? null) === 'conjuro' => $this->elegido($clave, $m, $this->manual->conjurosDe($m['de'])->pluck('name')->all()),
                    default                            => [],
                };
                foreach ($porNombre->only($nombres) as $conjuro) {
                    if (isset($m['recupera'])) {
                        $this->gratis[$conjuro->id] ??= $m['recupera'];
                    }
                    if (!$conjuros->has($conjuro->id)) {
                        $this->dados[$conjuro->id] = $m['caracteristica'] ?? null;
                        // Siempre listo, aunque no se guarde en character_spell
                        $conjuros[$conjuro->id] = (clone $conjuro)->setRelation('pivot', (new Pivot())->setTable('character_spell')->forceFill(['is_prepared' => true]));
                    }
                }
            }
        }

        return $conjuros->values();
    }

    // ---------- Cambios. Modifican el personaje sin guardarlo ----------

    /**
     * @param array $datos ya con los tipos validados (ver FichaController::poder)
     * @return array lo que hay que enseñar además de la ficha
     */
    public function cambia(string $accion, array $datos): array
    {
        $resultado = match ($accion) {
            // Con puntos negativos los devuelve
            'gasta'      => $this->gasta($datos['puntos']),
            'entrena'    => $this->guarda(['pb' => min(self::PB_MAXIMO, max(1, $this->poder['pb'] + $datos['puntos']))]),
            // null: vuelve a calcularse
            'nivel'      => $this->guarda(['nivel_manual' => $datos['valor'] ?? null]),
            'arte'       => $this->cambiaArte($datos['arte'], $datos['cambio']),
            'alma'       => $this->cambiaAlma($datos['conjuro'], $datos['quita'] ?? false),
            'aprende'    => $this->aprende($datos['id'], $datos['nivel']),
            'transforma' => $this->transforma($datos['id'], $datos['nivel'], $datos['puntos'] ?? 0),
            'termina'    => $this->termina($datos['id']),
        };

        return $resultado ?? [];
    }

    // Un descanso largo devuelve los PB y acaba con las transformaciones
    public function descansa(): void
    {
        $this->guarda(['gastados' => 0, 'activas' => [], 'usadas' => []]);
    }

    private function guarda(array $campos): void
    {
        $this->pj->poder = [...$this->poder, ...$campos];
    }

    private function gasta(int $puntos, array $campos = []): void
    {
        if ($puntos > $this->quedan()) {
            $this->falla("No te quedan Puntos de Batalla: hacen falta $puntos y tienes {$this->quedan()}.");
        }
        $this->guarda(['gastados' => max(0, $this->maximo - $this->quedan() + $puntos), ...$campos]);
    }

    private function cambiaArte(string $nombre, int $cambio): void
    {
        $arte = $this->artes[$nombre] ?? $this->falla('Esa arte no existe.');
        if ($cambio > 0 ? $arte['sube'] : $arte['baja']) {
            $this->guarda(['artes' => [...$this->poder['artes'], $nombre => min(4, max(-4, ($this->poder['artes'][$nombre] ?? 0) + $cambio))]]);
        }
    }

    private function cambiaAlma(int $id, bool $quita): void
    {
        $alma = $this->poder['alma'];
        if ($quita) {
            $this->guarda(['alma' => array_values(array_diff($alma, [$id]))]);

            return;
        }
        $conjuro = $this->manual->conjuros()[$id] ?? null;
        match (true) {
            !$conjuro?->level                         => $this->falla('Con el arte de Alma se aprenden conjuros de nivel 1 o más.'),
            in_array($id, $alma, true)                => $this->falla('Ya conoces ese conjuro.'),
            count($alma) >= $this->maximoDeAlma()     => $this->falla('Ya conoces todos los conjuros que da tu arte de Alma.'),
            $conjuro->level > $this->nivelDeAlma()    => $this->falla('Ese conjuro es de un nivel demasiado alto para ti.'),
            default                                   => $this->guarda(['alma' => [...$alma, $id]]),
        };
    }

    // Con nivel 0 la olvida
    private function aprende(int $id, int $nivel): void
    {
        $t = $this->manual->transformaciones()[$id] ?? null;
        if (!$t || !$this->esSuya($t)) {
            $this->falla('Tu origen no puede aprender esta transformación.');
        }
        if ($nivel && !collect($t['clases'])->contains('nivel', $nivel)) {
            $this->falla('Esta transformación no tiene esa clase.');
        }
        $otras = array_values(array_filter($this->poder['aprendidas'], fn ($a) => $a['id'] !== $id));
        $this->guarda(['aprendidas' => $nivel ? [...$otras, ['id' => $id, 'nivel' => $nivel]] : $otras]);
    }

    private function transforma(int $id, int $nivel, int $puntos): void
    {
        $t = $this->manual->transformaciones()[$id] ?? null;
        $clase = collect($t['clases'] ?? [])->firstWhere('nivel', $nivel);
        if (!$clase || !$this->esSuya($t) || $nivel > $this->dominada($t)) {
            $this->falla('Todavía no dominas esta transformación.');
        }
        if (in_array($id, $this->poder['usadas'], true)) {
            $this->falla("No puedes repetir {$t['name']} hasta un descanso largo.");
        }
        if (is_array($clase['pb']) && ($puntos < $clase['pb'][0] || $puntos > $clase['pb'][1])) {
            $this->falla("Elige entre {$clase['pb'][0]} y {$clase['pb'][1]} Puntos de Batalla.");
        }
        if ($this->activas->contains('id', $id)) {
            $this->falla("Ya estás en {$t['name']}.");
        }
        // Dos a la vez, solo si una de ellas se puede acumular
        $otra = $this->activas->first(fn ($a) => empty($a['acumulable']));
        if ($otra && empty($t['acumulable'])) {
            $this->falla("Deja antes {$otra['name']}: no se pueden usar a la vez.");
        }

        $pb = is_array($clase['pb']) ? $puntos : $clase['coste'];
        $this->gasta($pb, [
            'activas' => [...$this->poder['activas'], ['id' => $id, 'nivel' => $nivel, 'pb' => $pb]],
            'usadas'  => [...$this->poder['usadas'], ...(empty($t['descanso']) ? [] : [$id])],
        ]);
        // Los temporales no se suman: vale el mayor
        if (!empty($t['temporales'])) {
            $ficha = new FichaCalculada($this->pj);
            $temporales = $t['temporales'] === 'maximos' ? $ficha->hpMax() : random_int(1, $this->caras($t['arte'])) + $ficha->mod('CHA');
            $this->pj->hp_temp = max($this->pj->hp_temp, $temporales);
        }
    }

    // Al acabar, la prueba de estrés. Si va junto a otra y se puede acumular, se tira dos veces y vale la menor
    private function termina(int $id): array
    {
        $t = $this->activas->firstWhere('id', $id) ?? $this->falla('Esa transformación ya ha terminado.');
        $caras = $this->caras($t['arte']);
        $tiradas = [];
        for ($i = 0; $i < (!empty($t['acumulable']) && $this->activas->count() > 1 ? 2 : 1); $i++) {
            $tiradas[] = [random_int(1, 20), random_int(1, $caras)];
        }
        $total = min(array_map('array_sum', $tiradas));
        $clases = $this->clasesHasta($t, $t['nivel']);
        $cd = end($clases)['cd'];
        $agotamiento = $total >= $cd ? 0 : count($clases);

        $this->guarda(['activas' => array_values(array_filter($this->poder['activas'], fn ($a) => $a['id'] !== $id))]);
        $estados = $this->pj->estados ?? [];
        $this->pj->estados = ['lista' => $estados['lista'] ?? [], 'agotamiento' => min(6, ($estados['agotamiento'] ?? 0) + $agotamiento)];
        if (!empty($t['temporales'])) {
            $this->pj->hp_temp = 0;
        }

        return ['estres' => [
            'nombre' => $t['name'], 'tiradas' => $tiradas, 'caras' => $caras, 'total' => $total, 'cd' => $cd,
            'superada' => !$agotamiento, 'agotamiento' => $agotamiento,
        ]];
    }

    private function falla(string $mensaje): never
    {
        throw ValidationException::withMessages(['poder' => $mensaje]);
    }
}
