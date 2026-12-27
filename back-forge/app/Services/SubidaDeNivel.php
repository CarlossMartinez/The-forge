<?php

namespace App\Services;

use App\Models\Character;
use App\Models\Clase;
use App\Models\Feat;
use App\Models\Manual;
use App\Models\Spell;
use App\Models\Stat;
use App\Models\Subclass;
use App\Models\User;
use App\Support\Dnd5e;
use App\Support\Modificadores;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * ? Sube un nivel a un personaje con las reglas de D&D 5e.
 * ? opciones() dice qué se gana y qué hay que elegir; aplicar() valida lo elegido contra eso mismo y lo guarda.
 */
class SubidaDeNivel
{
    /** @var Collection<int, int> clase_id => nivel */
    private Collection $niveles;

    // Con los bonos de raza, dotes...: son los valores que cuentan para los máximos y los requisitos
    private FichaCalculada $ficha;

    public function __construct(private Character $personaje, private User $user)
    {
        $personaje->load('clases.subclass', 'stats', 'spells', 'feats', 'passives');
        $this->ficha = new FichaCalculada($personaje, conObjetos: false);
        $this->niveles = $personaje->clases->mapWithKeys(fn (Clase $c) => [$c->id => (int) $c->pivot->level]);

        // Hay personajes cuyo nivel se cambió sin tocar el de su clase. Con una sola clase no hay duda de cuál es.
        if ($this->niveles->count() === 1) {
            $this->niveles = $this->niveles->map(fn (int $nivel) => max($nivel, (int) $personaje->level));
        }
    }

    public function nivelNuevo(): int
    {
        return $this->niveles->sum() + 1;
    }

    public function opciones(?int $claseId = null, ?int $subclaseId = null): array
    {
        if ($this->nivelNuevo() > Dnd5e::NIVEL_MAXIMO) {
            $this->falla('nivel', 'El personaje ya tiene el nivel máximo.');
        }

        $clases = $this->clasesDisponibles();
        $claseId ??= $this->niveles->sortDesc()->keys()->first() ?? $clases->first()['id'] ?? null;
        $elegida = $clases->firstWhere('id', $claseId);
        if (!$elegida) {
            $this->falla('clase_id', 'No puedes usar esta clase: su manual no es tuyo y no está activo.');
        }
        if (!$elegida['disponible']) {
            $this->falla('clase_id', $elegida['motivo']);
        }

        $clase = Clase::with('passives')->find($claseId);
        $nivelClase = $elegida['nivel'] + 1;
        $reglas = $clase->reglas();

        // Subclase: la que ya tiene o la que está eligiendo ahora
        $subclase = $this->subclaseActual($claseId);
        $eligeSubclase = !$subclase && $nivelClase >= $reglas['subclass_level'];
        $subclases = $eligeSubclase
            ? $this->usables(Subclass::query())->where('clase_id', $claseId)->orderBy('name')->get()
            : collect();
        if ($subclaseId) {
            $subclase = $subclases->firstWhere('id', $subclaseId)
                ?? $this->falla('subclass_id', 'No puedes elegir esta subclase.');
        }

        $mejora = in_array($nivelClase, $reglas['asi_levels']);
        $experiencia = Dnd5e::EXPERIENCIA[$this->nivelNuevo()];

        return [
            'nivel_actual' => $this->niveles->sum(),
            'nivel_nuevo'  => $this->nivelNuevo(),
            'competencia'  => [
                'antes'   => Dnd5e::competencia($this->niveles->sum()),
                'despues' => Dnd5e::competencia($this->nivelNuevo()),
            ],
            'experiencia' => [
                'actual'     => (int) $this->personaje->experience,
                'necesaria'  => $experiencia,
                'suficiente' => $this->personaje->experience >= $experiencia,
            ],
            'clases' => $clases->values(),
            'clase'  => [
                'id'      => $clase->id,
                'name'    => $clase->name,
                'nivel'   => $nivelClase,
                'hit_die' => $clase->hit_die,
                'media'   => intdiv($clase->hit_die, 2) + 1,
            ],
            'mod_constitucion' => $this->modConstitucion(),
            'subclase' => [
                'actual'   => $subclase?->only('id', 'name'),
                'elegir'   => $eligeSubclase,
                'opciones' => $subclases->map->only('id', 'name', 'description', 'manual_code')->values(),
            ],
            'mejora' => [
                'elegir'          => $mejora,
                'maximo'          => Dnd5e::CARACTERISTICA_MAXIMA,
                'caracteristicas' => $mejora ? $this->personaje->stats->map(fn ($s) => [
                    'id' => $s->id, 'name' => $s->name, 'value' => $this->valor($s),
                ])->values() : [],
                'dotes' => $mejora ? $this->usables(Feat::query())
                    ->whereNotIn('id', $this->ficha->feats->pluck('id'))->orderBy('name')->get()
                    ->filter(fn (Feat $d) => $this->cumple($d->requisito ?? []))
                    ->map->only('id', 'name', 'description', 'manual_code')->values() : [],
            ],
            'rasgos'   => $this->rasgosNuevos($clase, $subclase, $nivelClase),
            'escalas'  => $this->escalas($reglas['escalas'], $nivelClase),
            'hechizos' => $this->hechizos($clase, $subclase, $nivelClase),
            'espacios' => [
                'antes'   => (object) Dnd5e::espacios($this->lanzadores()),
                'despues' => (object) Dnd5e::espacios([...$this->lanzadores($clase->id), [$clase->tipoLanzador($subclase), $nivelClase]]),
            ],
        ];
    }

    /**
     * @param array $datos ya con los tipos validados (ver LevelUpRequest)
     */
    public function aplicar(array $datos): void
    {
        $claseId = (int) $datos['clase_id'];
        $subclaseId = isset($datos['subclass_id']) ? (int) $datos['subclass_id'] : null;
        $opciones = $this->opciones($claseId, $subclaseId);

        if ($opciones['subclase']['opciones']->isNotEmpty() && !$subclaseId) {
            $this->falla('subclass_id', 'A este nivel tienes que elegir una subclase.');
        }

        $puntos = $this->validaMejora($opciones['mejora'], $datos['mejora'] ?? null);
        [$aprendidos, $olvidado] = $this->validaHechizos($opciones['hechizos'], $datos);

        $dado = $opciones['clase']['hit_die'];
        $tirada = $datos['hp_metodo'] === 'media' ? $opciones['clase']['media'] : (int) $datos['hp_tirada'];
        if ($tirada > $dado) {
            $this->falla('hp_tirada', "La tirada no puede ser mayor que $dado.");
        }

        $personaje = $this->personaje;
        $modAntes = $this->modConstitucion();
        $porNivelAntes = $this->ficha->hpPorNivel();
        foreach ($puntos as $statId => $suma) {
            $stat = $personaje->stats->find($statId);
            $personaje->stats()->updateExistingPivot($statId, ['value' => $stat->pivot->value + $suma]);
        }
        if (isset($datos['mejora']['feat_id'])) {
            $personaje->feats()->attach($datos['mejora']['feat_id']);
        }

        $pivote = ['level' => $opciones['clase']['nivel']];
        if ($subclaseId) {
            $pivote['subclass_id'] = $subclaseId;
        }
        $personaje->clases()->syncWithoutDetaching([$claseId => $pivote]);

        $personaje->passives()->syncWithoutDetaching($opciones['rasgos']->pluck('id')->all());

        // Con el nivel, los rasgos y la dote ya puestos se ve cuánto cambian la Constitución y los PG por nivel
        $personaje->level = $opciones['nivel_nuevo'];
        $despues = new FichaCalculada($personaje->unsetRelations(), conObjetos: false);
        $mod = $despues->mod('CON');

        // Como mínimo se gana 1. Si sube el modificador de Constitución, cuenta también para los niveles anteriores.
        $hp = max(1, $tirada + $mod) + ($mod - $modAntes) * $opciones['nivel_actual'];
        $porNivel = $despues->hpPorNivel() * $opciones['nivel_nuevo'] - $porNivelAntes * $opciones['nivel_actual'];
        $personaje->update([
            'level'      => $opciones['nivel_nuevo'],
            'hp_max'     => $personaje->hp_max + $hp,
            'hp_current' => $personaje->hp_current + $hp + $porNivel,
        ]);

        if ($olvidado) {
            $personaje->spells()->detach($olvidado);
        }
        foreach ($aprendidos as $hechizo) {
            // Los trucos y los conjuros "conocidos" están siempre listos; el resto se prepara cada día
            $listo = $hechizo['level'] === 0 || $opciones['hechizos']['modo'] === 'known';
            $personaje->spells()->attach($hechizo['id'], ['is_prepared' => $listo]);
        }
        $personaje->spells()->syncWithoutDetaching(
            $personaje->fresh()->conjurosDeSubclase()->mapWithKeys(fn ($id) => [$id => ['is_prepared' => true]])->all()
        );

        DB::table('spell_slots')->insertOrIgnore(array_map(
            fn (int $nivel) => ['character_id' => $personaje->id, 'spell_level' => $nivel, 'slots_used' => 0],
            array_keys((array) $opciones['espacios']['despues'])
        ));

        $personaje->sincronizaManuales();
    }

    /**
     * ? Conjuros que puede añadir a la ficha sin subir de nivel (preparar otros, copiar en el libro...).
     */
    public function conjurosDisponibles(): Collection
    {
        return $this->personaje->clases->toBase()
            ->flatMap(function (Clase $c) {
                $hechizos = $this->hechizos($c, $c->subclaseElegida(), $this->niveles[$c->id]);

                return [...($hechizos['opciones'] ?? []), ...($hechizos['siempre'] ?? [])];
            })
            ->unique('id')->sortBy([['level', 'asc'], ['name', 'asc']])->values();
    }

    /**
     * ? Comprueba los conjuros elegidos al crear un personaje de nivel 1.
     *
     * @return Collection los que aprende
     */
    public function conjurosIniciales(int $claseId, ?int $subclaseId, array $ids): Collection
    {
        $opcion = $this->opciones($claseId, $subclaseId)['hechizos'];

        return $this->validaHechizos($opcion, ['hechizos' => $ids])[0];
    }

    /**
     * ? Las clases que ya tiene (siempre puede seguir con ellas) y las que puede añadir como multiclase.
     */
    private function clasesDisponibles(): Collection
    {
        $actuales = $this->personaje->clases->unique('id');
        $falta = $actuales->map(fn (Clase $c) => $this->requisitoQueFalta($c))->filter()->first();

        $nuevas = $this->usables(Clase::query())->whereNotIn('id', $actuales->modelKeys())->orderBy('name')->get();

        return $actuales->toBase()->map(fn (Clase $c) => $this->opcionClase($c))
            ->concat($nuevas->toBase()->map(fn (Clase $c) => $this->opcionClase(
                $c,
                // El primer nivel de todos no es multiclase
                $actuales->isEmpty() ? null : $falta ?? $this->requisitoQueFalta($c)
            )));
    }

    private function opcionClase(Clase $clase, ?string $motivo = null): array
    {
        return [
            'id'          => $clase->id,
            'name'        => $clase->name,
            'manual_code' => $clase->manual_code,
            'nivel'       => $this->niveles[$clase->id] ?? 0,
            'disponible'  => $motivo === null,
            'motivo'      => $motivo,
        ];
    }

    // Requisito de una dote: {"origen": [uno de estos], siglas: mínimo}
    private function cumple(array $requisito): bool
    {
        $origenes = $requisito['origen'] ?? [];
        unset($requisito['origen']);

        return (!$origenes || array_intersect($origenes, [$this->personaje->race?->name, $this->personaje->subrace?->name]))
            && collect($requisito)->every(fn (int $minimo, string $siglas) => $this->ficha->valor($siglas) >= $minimo);
    }

    // Requisitos de multiclase: basta con cumplir uno de los grupos
    private function requisitoQueFalta(Clase $clase): ?string
    {
        $grupos = $clase->reglas()['multiclass'];
        if (!$grupos) {
            return null;
        }

        $valores = $this->personaje->stats->mapWithKeys(fn ($s) => [Dnd5e::siglas($s->name) => $this->valor($s)]);
        foreach ($grupos as $grupo) {
            if (collect($grupo)->every(fn (int $minimo, string $siglas) => ($valores[$siglas] ?? 10) >= $minimo)) {
                return null;
            }
        }

        $texto = collect($grupos)
            ->map(fn (array $grupo) => collect($grupo)->map(fn ($minimo, $siglas) => "$siglas $minimo")->implode(' y '))
            ->implode(' o ');

        return "Para multiclase, {$clase->name} requiere $texto.";
    }

    // Todos los que le tocan hasta este nivel y no tiene, así se recuperan los que faltaran de niveles anteriores
    private function rasgosNuevos(Clase $clase, ?Subclass $subclase, int $nivel): Collection
    {
        return $clase->passives->toBase()
            ->concat($subclase ? $subclase->passives : [])
            ->filter(fn ($p) => $p->pivot->level_required <= $nivel)
            ->whereNotIn('id', $this->personaje->passives->modelKeys())
            ->unique('id')
            ->sortBy('pivot.level_required')
            ->map(fn ($p) => [...$p->only('id', 'name', 'description'), 'nivel' => (int) $p->pivot->level_required])
            ->values();
    }

    private function escalas(array $escalas, int $nivel): array
    {
        $cambios = [];
        foreach ($escalas as $nombre => $tabla) {
            $antes = Dnd5e::escalon($tabla, $nivel - 1, null);
            $despues = Dnd5e::escalon($tabla, $nivel, null);
            if ($antes !== $despues) {
                $cambios[] = ['nombre' => $nombre, 'antes' => $antes, 'despues' => $despues];
            }
        }

        return $cambios;
    }

    // Tipo de lanzador y nivel de cada clase que ya tiene (ver Dnd5e::espacios)
    private function lanzadores(?int $menosClaseId = null): array
    {
        return $this->personaje->clases->where('id', '!=', $menosClaseId)->toBase()
            ->map(fn (Clase $c) => [$c->tipoLanzador($c->subclaseElegida()), $this->niveles[$c->id]])
            ->values()->all();
    }

    /**
     * ? Trucos y conjuros que puede aprender. Un límite null es "sin límite": la clase los prepara de toda su
     * ? lista, o es de un manual que no define cuántos se conocen.
     */
    private function hechizos(Clase $clase, ?Subclass $subclase, int $nivel): ?array
    {
        $tipo = $clase->tipoLanzador($subclase);
        if (!$tipo) {
            return null;
        }

        // Si lanza por la subclase (p. ej. Arcane Trickster) manda la tabla y la lista de la subclase
        $porSubclase = !$clase->tipoLanzador(null);
        $reglas = $porSubclase ? $subclase->progression : $clase->reglas();
        $lista = $porSubclase ? ($reglas['spell_list'] ?? $clase->id) : $clase->id;
        $nivelMaximo = Dnd5e::nivelMaximoDeConjuro($tipo, $nivel);

        $disponibles = $this->usables(Spell::query())
            ->where('level', '<=', $nivelMaximo)
            ->where(fn (Builder $q) => $q
                ->whereIn('id', DB::table('clase_spell')->where('clase_id', $lista)->select('spell_id'))
                ->when($subclase, fn (Builder $q) => $q
                    ->orWhereIn('id', DB::table('subclass_spell')->where('subclass_id', $subclase->id)->select('spell_id'))))
            ->orderBy('level')->orderBy('name')->get();

        [$conocidos, $nuevos] = $disponibles->partition(fn (Spell $s) => $this->personaje->spells->contains('id', $s->id));

        // Lo que se gana en este nivel, más lo que le faltara de los anteriores
        $limite = function (?array $tabla, int $yaTiene) use ($nivel) {
            if ($tabla === null) {
                return null;
            }
            $total = Dnd5e::escalon($tabla, $nivel);

            return max(0, $total - Dnd5e::escalon($tabla, $nivel - 1), $total - $yaTiene);
        };

        $trucos = $limite($reglas['cantrips'] ?? null, $conocidos->where('level', 0)->count());
        $conjuros = $nivelMaximo ? $limite($reglas['spells'] ?? null, $conocidos->where('level', '>', 0)->count()) : 0;
        if ($trucos === 0 && $conjuros === 0 && !$nivelMaximo) {
            return null;
        }

        // Los de dominio o juramento vienen con el nivel: no se eligen
        $propios = $clase->daConjurosSiemprePreparados($subclase)
            ? DB::table('subclass_spell')->where('subclass_id', $subclase->id)->pluck('spell_id')->all()
            : [];
        [$siempre, $nuevos] = $nuevos->partition(fn (Spell $s) => in_array($s->id, $propios));

        $resumen = fn (Collection $hechizos) => $hechizos->toBase()->map->only('id', 'name', 'description', 'level', 'school', 'manual_code', 'datos')->values();
        $modo = $reglas['spell_mode'] ?? 'prepared';

        return [
            'modo'         => $modo,
            'nivel_maximo' => $nivelMaximo,
            'trucos'       => $trucos,
            'conjuros'     => $conjuros,
            'opciones'     => $resumen($nuevos),
            'siempre'      => $resumen($siempre),
            'preparados'   => $modo === 'known' ? null : $this->preparados($tipo, $nivel, $reglas['ability'] ?? $clase->spellcasting_ability ?? 'INT'),
            // Quien tiene un número fijo de conjuros conocidos puede cambiar uno en cada nivel
            'cambiables'   => $modo === 'known' ? $resumen($conocidos->where('level', '>', 0)) : [],
        ];
    }

    // Cuántos podrá tener preparados. La característica va aparte porque puede subir en este mismo nivel
    private function preparados(string $tipo, int $nivel, string $caracteristica): array
    {
        $siglas = Dnd5e::siglas($caracteristica);
        $mod = $this->ficha->mod($siglas);

        return [
            'caracteristica' => $siglas,
            'antes'          => Dnd5e::preparados($tipo, $nivel - 1, $mod),
            'despues'        => Dnd5e::preparados($tipo, $nivel, $mod),
        ];
    }

    /**
     * @return array<int, int> stat_id => puntos que sube
     */
    private function validaMejora(array $opcion, ?array $mejora): array
    {
        $dote = $mejora['feat_id'] ?? null;
        $puntos = collect($mejora['caracteristicas'] ?? [])->mapWithKeys(fn ($c) => [(int) $c['id'] => (int) $c['puntos']]);

        if (!$opcion['elegir']) {
            if ($dote || $puntos->isNotEmpty()) {
                $this->falla('mejora', 'A este nivel no hay mejora de característica.');
            }

            return [];
        }

        if ($dote) {
            if ($puntos->isNotEmpty()) {
                $this->falla('mejora', 'Elige una dote o una mejora de característica, no las dos.');
            }
            if (!$opcion['dotes']->contains('id', $dote)) {
                $this->falla('mejora.feat_id', 'No puedes elegir esta dote.');
            }

            return [];
        }

        // Si ya no hay nada que mejorar no se puede exigir
        $margen = collect($opcion['caracteristicas'])
            ->mapWithKeys(fn ($s) => [$s['id'] => max(0, Dnd5e::CARACTERISTICA_MAXIMA - $s['value'])]);
        $aRepartir = min(2, $margen->sum());

        if ($puntos->sum() !== $aRepartir) {
            $this->falla('mejora', "Reparte $aRepartir puntos de característica o elige una dote.");
        }
        foreach ($puntos as $id => $suma) {
            if ($suma > ($margen[$id] ?? 0)) {
                $this->falla('mejora', 'Ninguna característica puede pasar de ' . Dnd5e::CARACTERISTICA_MAXIMA . ' con esta mejora.');
            }
        }

        return $puntos->all();
    }

    /**
     * @return array{0: Collection, 1: ?int} los que aprende y el que olvida
     */
    private function validaHechizos(?array $opcion, array $datos): array
    {
        $ids = collect($datos['hechizos'] ?? []);
        $olvidado = $datos['hechizo_olvidado'] ?? null;
        if (!$opcion) {
            if ($ids->isNotEmpty() || $olvidado) {
                $this->falla('hechizos', 'A este nivel no aprendes hechizos.');
            }

            return [collect(), null];
        }

        $elegidos = $opcion['opciones']->whereIn('id', $ids);
        if ($elegidos->count() !== $ids->count()) {
            $this->falla('hechizos', 'Has elegido un hechizo que no puedes aprender.');
        }
        if ($olvidado && !collect($opcion['cambiables'])->contains('id', $olvidado)) {
            $this->falla('hechizo_olvidado', 'No puedes cambiar ese hechizo.');
        }

        $conjuros = $elegidos->where('level', '>', 0)->count();
        if ($olvidado && $conjuros === 0) {
            $this->falla('hechizo_olvidado', 'Para olvidar un hechizo tienes que aprender otro en su lugar.');
        }
        if ($opcion['trucos'] !== null && $elegidos->where('level', 0)->count() > $opcion['trucos']) {
            $this->falla('hechizos', "Puedes aprender {$opcion['trucos']} trucos como máximo.");
        }
        $maximo = $opcion['conjuros'] === null ? null : $opcion['conjuros'] + ($olvidado ? 1 : 0);
        if ($maximo !== null && $conjuros > $maximo) {
            $this->falla('hechizos', "Puedes aprender $maximo conjuros como máximo.");
        }

        return [$elegidos, $olvidado];
    }

    private function subclaseActual(int $claseId): ?Subclass
    {
        return $this->personaje->clases->find($claseId)?->subclaseElegida();
    }

    private function modConstitucion(): int
    {
        return $this->ficha->mod('CON');
    }

    private function valor(Stat $stat): int
    {
        $siglas = Dnd5e::siglas($stat->name);

        // Las características de otros manuales no tienen cálculo propio
        return isset(Modificadores::CARACTERISTICAS[$siglas]) ? $this->ficha->valor($siglas) : (int) $stat->pivot->value;
    }

    private function usables(Builder $consulta): Builder
    {
        $manuales = Manual::usablesPor($this->user)->delApartado($this->personaje->esDragonBall());

        return $consulta->whereIn('manual_code', $manuales->select('manual_code'));
    }

    private function falla(string $campo, string $mensaje): never
    {
        throw ValidationException::withMessages([$campo => $mensaje]);
    }
}
