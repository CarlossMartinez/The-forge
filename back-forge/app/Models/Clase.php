<?php

namespace App\Models;

use App\Support\Dnd5e;
use App\Rules\EscalaPorNivel;
use App\Models\Concerns\ConRasgos;
use Illuminate\Database\Eloquent\Model;

class Clase extends Model
{
    use ConRasgos;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'description',
        'hit_die',
        'spellcaster',
        'spellcasting_ability',
        'manual_code',
        'modificadores',
    ];

    protected $hidden = ['created_at', 'updated_at'];

    protected $casts = ['progression' => 'array', 'modificadores' => 'array'];

    /**
     * ? Reglas de nivel. Lo que la clase no defina (p. ej. una de un manual casero) sale de aquí:
     * ? caster: full, half, third, pact (brujo) o null · multiclass: grupos de mínimos, basta con cumplir uno
     * ? spell_mode: known (conocidos), spellbook (libro) o prepared (prepara de toda su lista)
     * ? cantrips, spells y escalas: tablas por escalones (ver Dnd5e::escalon); null es "sin límite"
     * ? equipo: grupos de alternativas para empezar, [[{"nombre": 1}, ...], ...] · oro: dados para empezar con dinero ("5d4" o "5d4x10")
     */
    public function reglas(): array
    {
        return array_merge([
            'caster'         => $this->spellcaster ? 'full' : null,
            'subclass_level' => 3,
            'asi_levels'     => [4, 8, 12, 16, 19],
            'multiclass'     => [],
            'spell_mode'     => 'prepared',
            'cantrips'       => null,
            'spells'         => null,
            'escalas'        => [],
            'equipo'         => [],
            'oro'            => null,
        ], $this->progression ?? []);
    }

    /**
     * ? Lo que se puede cambiar desde el editor. El resto de reglas() se conserva como estuviera.
     */
    public static function reglasProgresion(): array
    {
        return [
            'progresion'                => 'sometimes|array',
            'progresion.caster'         => 'nullable|string|in:full,half,third,pact',
            'progresion.subclass_level' => 'sometimes|integer|min:1|max:20',
            'progresion.spell_mode'     => 'sometimes|string|in:known,spellbook,prepared',
            'progresion.cantrips'       => ['nullable', 'array', new EscalaPorNivel()],
            'progresion.spells'         => ['nullable', 'array', new EscalaPorNivel()],
            'progresion.oro'            => ['nullable', 'string', 'regex:/^\d{1,2}d\d{1,2}(x\d{1,3})?$/'],
        ];
    }

    public function guardaProgresion(?array $progresion): void
    {
        if ($progresion !== null) {
            $this->forceFill(['progression' => array_merge($this->progression ?? [], $progresion)])->save();
        }
    }

    // Una clase que no lanza conjuros puede hacerlo por su subclase
    public function tipoLanzador(?Subclass $subclase): ?string
    {
        return $this->reglas()['caster'] ?? $subclase?->progression['caster'] ?? null;
    }

    // Dominios, juramentos y círculos. En las que conocen conjuros o tienen libro, la subclase solo amplía la lista
    public function daConjurosSiemprePreparados(?Subclass $subclase): bool
    {
        return $subclase && $this->tipoLanzador(null) && $this->reglas()['spell_mode'] === 'prepared';
    }

    /**
     * ? La subclase que eligió el personaje, si la clase viene de Character::clases.
     * ? Se ignora si es de otra clase (hay datos de prueba así).
     */
    public function subclaseElegida(): ?Subclass
    {
        return $this->subclass->firstWhere('id', $this->pivot->subclass_id);
    }

    // Valor actual de lo que escala con el nivel, p. ej. Sneak Attack => 3d6
    public function escalasEnNivel(int $nivel): array
    {
        return array_filter(array_map(
            fn (array $tabla) => Dnd5e::escalon($tabla, $nivel, null),
            $this->reglas()['escalas']
        ));
    }

    public function manual()
    {
        // La PK de manuals es manual_code, así que la FK hay que indicarla (por defecto buscaría manual_manual_code)
        return $this->belongsTo(Manual::class, 'manual_code');
    }

    public function character()
    {
        return $this->hasMany(Character::class);
    }

    public function subclass()
    {
        return $this->hasMany(Subclass::class);
    }

    public function spells()
    {
        return $this->belongsToMany(Spell::class, 'clase_spell');
    }

    public function passives()
    {
        return $this->belongsToMany(Passive::class, 'clase_passive')
            ->withPivot('level_required');
    }

    public function proeficiencies()
    {
        return $this->belongsToMany(Proeficiencie::class, 'clase_proeficiencie', 'clase_id', 'proeficiencie_id');
    }

}
