<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Passive extends Model
{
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
    protected $hidden = ['created_at', 'updated_at'];

    protected $casts = ['modificadores' => 'array'];

    public function manual()
    {
        return $this->belongsTo(Manual::class);
    }

    public function characters()
    {
        return $this->belongsToMany(Character::class, 'character_passive');
    }

    public function races(){
        return $this->belongsToMany(Race::class, 'race_passive');
    }

    public function subraces(){
        return $this->belongsToMany(Subrace::class, 'subrace_passive')->withPivot('level_required');
    }

    public function classes(){
        return $this->belongsToMany(Clase::class, 'clase_passive')->withPivot('level_required');
    }   

    public function subclasses(){
        return $this->belongsToMany(Subclass::class, 'subclass_passive')->withPivot('level_required');
    }

}
