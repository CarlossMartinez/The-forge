<?php

namespace App\Models;

use App\Models\Concerns\ConRasgos;
use Illuminate\Database\Eloquent\Model;

class Subrace extends Model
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
        'race_id',
        'modificadores',
    ];
    protected $hidden = ['created_at', 'updated_at'];

    protected $casts = ['modificadores' => 'array'];

    public function manual()
    {
        return $this->belongsTo(Manual::class);
    }

    public function race()
    {
        return $this->belongsTo(Race::class);
    }

    public function character()
    {
        return $this->hasMany(Character::class);
    }

    public function passives(){
        return $this->belongsToMany(Passive::class  , 'subrace_passive')->withPivot('level_required');
    }
}
