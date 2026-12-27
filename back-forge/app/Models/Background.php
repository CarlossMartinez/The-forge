<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Background extends Model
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
        'datos',
    ];
    protected $hidden = ['created_at', 'updated_at'];

    protected $casts = ['modificadores' => 'array', 'datos' => 'array'];

    // Ideas para interpretarlo: [[nombre, descripción], ...] en datos.rasgos. No se guardan en el personaje
    public function rasgos(): array
    {
        return array_map(fn ($r) => ['name' => $r[0], 'description' => $r[1], 'nivel' => 1], $this->datos['rasgos'] ?? []);
    }

    public function manual()
    {
        return $this->belongsTo(Manual::class);
    }

    public function character()
    {
        return $this->hasMany(Character::class);
    }

    public function proeficiencies()
    {
        return $this->belongsToMany(Proeficiencie::class, 'background_proeficiencie', 'background_id', 'proeficiencie_id');
    }
}
