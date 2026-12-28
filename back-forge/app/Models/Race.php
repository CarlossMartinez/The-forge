<?php

namespace App\Models;

use App\Models\Concerns\ConRasgos;
use Illuminate\Database\Eloquent\Model;

class Race extends Model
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
        'modificadores',
    ];

    public function manual()
    {
        return $this->belongsTo(Manual::class);
    }
    protected $hidden = ['created_at', 'updated_at'];

    protected $casts = ['modificadores' => 'array', 'datos' => 'array'];

    public function character()
    {
        return $this->hasMany(Character::class);
    }

    public function subraces()
    {
        return $this->hasMany(Subrace::class);
    }

    public function passives(){
        return $this->belongsToMany(Passive::class  , 'race_passive');
    }
}

