<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use App\Models\User;
use App\Models\Race;
use App\Models\Subrace;
use App\Models\Background;
use App\Models\Clase;
use App\Models\Subclass;
use App\Models\Manual;
use App\Models\Stat;
use App\Models\Spell;
use App\Models\Item;
use App\Models\Feat;
use App\Models\Passive;
use App\Models\Proeficiencie;
use App\Models\Folder;
use App\Models\spellSlots;
use App\Services\FichaCalculada;
use App\Support\Dnd5e;
use Illuminate\Support\Collection as SupportCollection;
use Illuminate\Validation\ValidationException;
class Character extends Model
{
    use HasFactory;

    // Todo lo que hace falta para devolver la ficha completa (ver CharacterResource)
    public const FICHA = [
        'race.passives', 'subrace.passives', 'background.proeficiencies', 'clases.subclass', 'clases.proeficiencies',
        'manual', 'manuals', 'stats', 'items', 'spells.classes:id', 'spells.subclasses:id', 'feats', 'passives', 'proeficiencies', 'spellSlots',
    ];

    protected $fillable = [
        'name', 'description', 'level', 'experience',
        'hp_max', 'hp_current', 'hp_temp', 'alignment',
        'image', 'enabled', 'user_id', 'race_id', 'subrace_id',
        'background_id', 'clase_id', 'subclass_id', 'manual_code',
        'suma_origen', 'ac_manual', 'inspiracion', 'elecciones', 'detalles', 'monedas', 'estados',
        'salvaciones_muerte', 'dados_golpe_gastados', 'recursos_gastados', 'poder',
    ];

    protected $hidden = ['created_at', 'updated_at', 'token_compartir'];

    /**
     * ? elecciones: clave de la elección => lo elegido (ver FichaCalculada)
     * ? detalles: textos libres (personalidad, ideales, notas...) · estados: {"lista": [...], "agotamiento": 0}
     */
    protected $casts = [
        'suma_origen' => 'boolean', 'inspiracion' => 'boolean', 'enabled' => 'boolean',
        'elecciones' => 'array', 'detalles' => 'array', 'monedas' => 'array', 'estados' => 'array',
        'salvaciones_muerte' => 'array', 'dados_golpe_gastados' => 'array', 'recursos_gastados' => 'array',
        // Solo en Dragon Ball: ver App\Services\PoderDeBatalla
        'poder' => 'array',
    ];

    // Lo decide su manual principal. Un personaje de un apartado no usa nada del otro
    public function esDragonBall(): bool
    {
        return (bool) $this->manual?->esDragonBall();
    }

    /**
     * ? Hace un cambio que puede mover la Constitución y ajusta los PG de todos los niveles.
     */
    public function conservandoPG(callable $cambio): void
    {
        $antes = new FichaCalculada($this->fresh(self::FICHA), conObjetos: false);
        $cambio();
        $despues = new FichaCalculada($this->fresh(self::FICHA), conObjetos: false);

        $diferencia = ($despues->mod('CON') - $antes->mod('CON')) * $this->level;
        $hpMax = max(1, $this->hp_max + $diferencia);
        $total = $diferencia + ($despues->hpPorNivel() - $antes->hpPorNivel()) * $this->level;
        $this->update([
            'hp_max'     => $hpMax,
            'hp_current' => min(max(0, $this->hp_current + $total), $hpMax + $despues->hpPorNivel() * $this->level),
        ]);
    }

    /**
     * ? Falla si alguna clase tiene preparados más conjuros de los que puede. Llamar dentro de una transacción,
     * ? con el cambio ya hecho.
     */
    public function compruebaPreparados(string $campo = 'conjuros'): void
    {
        foreach ((new FichaCalculada($this->fresh(self::FICHA)))->datos()['conjuros'] as $c) {
            if ($c['prepara'] && $c['preparados'] > $c['max_preparados']) {
                throw ValidationException::withMessages([
                    $campo => "Con {$c['clase']} puedes tener {$c['max_preparados']} conjuros preparados a la vez. Quita uno para preparar otro.",
                ]);
            }
        }
    }

    // Los PG de nivel 1 salen de la clase y de la Constitución con todos sus bonos
    public function ponPGIniciales(): void
    {
        $ficha = new FichaCalculada($this, conObjetos: false);
        $this->hp_max = max(1, $this->clases->first()->hit_die + $ficha->mod('CON'));
        $this->hp_current = $this->hp_max + $ficha->hpPorNivel();
    }

    // Rasgos que dan la raza, la subraza, las clases y las subclases con el nivel que tiene
    public function rasgosQueLeTocan(): Collection
    {
        $hasta = fn ($rasgos, int $nivel) => collect($rasgos)->filter(fn (Passive $p) => ($p->pivot->level_required ?? 1) <= $nivel);

        return (new Collection($this->race?->passives))
            ->concat($hasta($this->subrace?->passives, (int) $this->level))
            ->concat($this->clases->flatMap(fn (Clase $c) => $hasta($c->passives, (int) $c->pivot->level)
                ->concat($hasta($c->subclaseElegida()?->passives, (int) $c->pivot->level))))
            ->unique('id')->values();
    }

    /**
     * ? Conjuros que su subclase le da siempre preparados (dominio, juramento...) con el nivel que tiene.
     */
    public function conjurosDeSubclase(): SupportCollection
    {
        return $this->clases->toBase()->flatMap(function (Clase $c) {
            $subclase = $c->subclaseElegida();

            return $c->daConjurosSiemprePreparados($subclase)
                ? $subclase->spells->where('level', '<=', Dnd5e::nivelMaximoDeConjuro($c->tipoLanzador($subclase), (int) $c->pivot->level))->modelKeys()
                : [];
        })->unique()->values();
    }

    // Solo el dueño o un admin
    public function esDe(?User $user): bool
    {
        return $user && ((int) $user->role_id === 1 || (int) $this->user_id === (int) $user->id);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function race()
    {
        return $this->belongsTo(Race::class);
    }

    public function subrace()
    {
        return $this->belongsTo(Subrace::class);
    }

    public function background()
    {
        return $this->belongsTo(Background::class);
    }

    public function subclass()
    {
        return $this->belongsTo(Subclass::class, 'subclass_id');
    }

    public function manual()
    {
        return $this->belongsTo(Manual::class, 'manual_code', 'manual_code');
    }

    // ? Todos los manuales que usa. "manual" (characters.manual_code) es solo el principal.
    public function manuals()
    {
        return $this->belongsToMany(Manual::class, 'character_manual', 'character_id', 'manual_code');
    }

    /**
     * ? Guarda los manuales elegidos más los de todo lo que ya usa el personaje, así nunca
     * ? tiene algo de un manual que no aparece en su lista. Sin $elegidos conserva los que tenía.
     */
    public function sincronizaManuales(?array $elegidos = null): void
    {
        $actual = $this->fresh();
        $subclases = Subclass::findMany($actual->clases->pluck('pivot.subclass_id')->filter());

        $enUso = collect([$actual->race, $actual->subrace, $actual->background])
            ->concat($actual->clases)
            ->concat($subclases)
            ->concat($actual->items)
            ->concat($actual->spells)
            ->concat($actual->feats)
            ->concat($actual->passives)
            ->concat($actual->proeficiencies)
            ->filter()
            ->pluck('manual_code');

        $codigos = collect($elegidos ?? [$actual->manual_code, ...$actual->manuals->modelKeys()])
            ->concat($enUso)
            ->unique()
            ->values();

        if ($codigos->isEmpty()) {
            $codigos->push($actual->manual_code);
        }

        // El principal tiene que ser uno de la lista
        if (!$codigos->contains($actual->manual_code)) {
            $this->update(['manual_code' => $codigos->first()]);
        }

        $this->manuals()->sync($codigos->all());
    }

    public function stats()
    {
        return $this->belongsToMany(Stat::class, 'character_stat')
                    ->withPivot('value');
    }

    public function spells()
    {
        return $this->belongsToMany(Spell::class, 'character_spell')
                    ->withPivot('is_prepared');
    }

    public function items()
    {
        return $this->belongsToMany(Item::class, 'character_item')
                    ->withPivot('quantity', 'is_equipped', 'is_attuned');
    }

    public function feats()
    {
        return $this->belongsToMany(Feat::class, 'character_feat');
    }

    public function passives()
    {
        return $this->belongsToMany(Passive::class, 'character_passive');
    }

    public function proeficiencies()
    {
        return $this->belongsToMany(
            Proeficiencie::class,
            'character_proeficiencie',
            'character_id',
            'proeficiencie_id'
        );
    }
    public function clases()
    {
        return $this->belongsToMany(Clase::class, 'character_clase')
            ->withPivot('id', 'level', 'subclass_id')
            ->withTimestamps();
    }

    /**
     * @return array<int, int> nivel de conjuro => espacios que tiene en total
     */
    public function espaciosDeConjuro(): array
    {
        return Dnd5e::espacios($this->clases
            ->map(fn (Clase $c) => [$c->tipoLanzador($c->subclaseElegida()), (int) $c->pivot->level])
            ->all());
    }

    public function folders()
    {
        return $this->belongsToMany(Folder::class, 'character_folder');
    }

    public function spellSlots()
    {
        return $this->hasMany(spellSlots::class);
    }
}