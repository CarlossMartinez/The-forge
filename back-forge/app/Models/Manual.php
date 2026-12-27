<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Manual extends Model
{
    // manuals.system de lo que es del apartado de Dragon Ball. Lo demás es del de D&D: los dos no se mezclan
    public const DRAGON_BALL = 'Dragon Ball';

    protected $primaryKey = 'manual_code';
    public $incrementing = false; 
    protected $keyType = 'string'; 

    protected $fillable = ['manual_code', 'name', 'description', 'system', 'manual_type', 'is_active', 'user_id'];
    protected $hidden = ['created_at', 'updated_at', 'datos'];

    // ? datos: lo que es del manual entero y no de una tabla (ver App\Support\ManualDragonBall)
    protected $casts = ['datos' => 'array'];

    /**
     * ? Manuales que el usuario puede usar como base: los suyos (aunque estén desactivados)
     * ? y los activos de cualquiera. Un admin puede usarlos todos.
     */
    public function scopeUsablesPor(Builder $query, User $user): void
    {
        if ((int) $user->role_id === 1) {
            return;
        }

        $query->where(fn (Builder $q) => $q->where('is_active', true)->orWhere('user_id', $user->id));
    }

    public function esDragonBall(): bool
    {
        return $this->system === self::DRAGON_BALL;
    }

    public function scopeDelApartado(Builder $query, bool $dragonBall): void
    {
        $query->where('system', $dragonBall ? '=' : '!=', self::DRAGON_BALL);
    }

    public function classes()
    {
        return $this->hasMany(Clase::class, 'manual_code');
    }

    public function subclasses()
    {
        return $this->hasMany(Subclass::class,'manual_code');
    }

    public function passives()
    {
        return $this->hasMany(Passive::class, 'manual_code');
    }

    public function races()
    {
        return $this->hasMany(Race::class, 'manual_code');
    }

    public function subraces()
    {
        return $this->hasMany(Subrace::class, 'manual_code');
    }

    public function backgrounds()
    {
        return $this->hasMany(Background::class,'manual_code');
    }

    public function feats()
    {
        return $this->hasMany(Feat::class, 'manual_code');
    }

    public function items()
    {
        return $this->hasMany(Item::class, 'manual_code');
    }

    public function spells()
    {
        return $this->hasMany(Spell::class, 'manual_code');
    }

    public function stats()
    {
        return $this->hasMany(Stat::class, 'manual_code');
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}