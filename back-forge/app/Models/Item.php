<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Item extends Model
{
    public const REGLAS_DATOS = [
        'datos'                   => 'nullable|array',
        'datos.dano'              => ['nullable', 'string', 'regex:/^\d{1,2}(d\d{1,3})?$/'],
        'datos.versatil'          => ['nullable', 'string', 'regex:/^\d{1,2}d\d{1,3}$/'],
        'datos.tipo_dano'         => 'nullable|string|max:30',
        'datos.categoria'         => 'nullable|string|in:sencillas,marciales',
        'datos.distancia'         => 'nullable|boolean',
        'datos.alcance'           => 'nullable|string|max:50',
        'datos.propiedades'       => 'nullable|array|max:15',
        'datos.propiedades.*'     => 'string|max:50',
        'datos.base'              => 'nullable|string|max:80',
        'datos.armadura'          => 'nullable|string|in:ligera,intermedia,pesada,escudo',
        'datos.ca'                => 'nullable|required_with:datos.armadura|integer|min:0|max:30',
        'datos.desventaja_sigilo' => 'nullable|boolean',
        'datos.bono'              => 'nullable|integer|min:-10|max:10',
        'datos.sintonizacion'     => 'nullable|boolean',
    ];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'description',
        'type',
        'rarity',
        'weight', // ! antes 'wheight': la columna es weight y no se guardaba
        'value',
        'manual_code',
        'modificadores',
        'datos',
    ];
    protected $hidden = ['created_at', 'updated_at'];

    /**
     * ? datos: lo que hace falta para calcular con él.
     * ? Arma: dano ("1d8"), versatil, tipo_dano, categoria (sencillas o marciales), distancia, alcance, propiedades, base
     * ? Armadura: armadura (ligera, intermedia, pesada o escudo), ca, desventaja_sigilo
     * ? Cualquiera: bono (+1, +2...) y sintonizacion
     */
    protected $casts = ['modificadores' => 'array', 'datos' => 'array'];

    public function manual()
    {
        return $this->belongsTo(Manual::class);
    }

    public function characters()
    {
        return $this->belongsToMany(Character::class, 'character_item')->withPivot('quantity', 'is_equipped','is_attuned');
    }
}
