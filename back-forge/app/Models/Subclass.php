<?php

namespace App\Models;

use App\Models\Concerns\ConRasgos;
use Illuminate\Database\Eloquent\Model;

class Subclass extends Model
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
        'manual_code',
        'clase_id',
        'modificadores',
    ];
    protected $hidden = ['created_at', 'updated_at'];

    // Solo la tienen las subclases que dan conjuros a una clase que no lanza (ver Clase::reglas)
    protected $casts = ['progression' => 'array', 'modificadores' => 'array'];

    public function manual()
    {
        return $this->belongsTo(Manual::class);
    }

    public function class()
    {
        return $this->belongsTo(Clase::class, 'clase_id');
    }

    public function character()
    {
        return $this->hasMany(Character::class);
    }

    public function passives(){
        return $this->belongsToMany(Passive::class  , 'subclass_passive')
            ->withPivot('level_required');
    }

    public function spells()
    {
        return $this->belongsToMany(Spell::class, 'subclass_spell');
    }
    
}
