<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Clase extends Model
{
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
    ];

    protected $hidden = ['created_at', 'updated_at'];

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
        return $this->belongsToMany(Proeficiencie::class, 'clase_proficiencie');
    }

}
