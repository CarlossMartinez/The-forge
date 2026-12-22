<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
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
use App\Support\Dnd5e;
class Character extends Model
{
    use HasFactory;

    protected $fillable = [
        'name', 'description', 'level', 'experience',
        'hp_max', 'hp_current', 'hp_temp', 'alignment',
        'image', 'enabled', 'user_id', 'race_id', 'subrace_id',
        'background_id', 'clase_id', 'subclass_id', 'manual_code',
    ];

    protected $hidden = ['created_at', 'updated_at'];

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
            ->withPivot('level', 'subclass_id')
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