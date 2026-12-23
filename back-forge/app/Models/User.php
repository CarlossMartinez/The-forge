<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'username',
        'email',
        'image',
        'role_id',
        'github_id',
        'google_id',
    ];
    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'remember_token','created_at', 'updated_at'
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function role()
    {
        return $this->belongsTo(Role::class);
    }

    public function character()
    {
        return $this->hasMany(Character::class);
    }

    public function folders()
    {
        return $this->hasMany(Folder::class);
    }

    // Por el id, como en el resto de permisos de la API
    public function esAdmin(): bool
    {
        return (int) $this->role_id === 1;
    }

    // ! Con las rutas cacheadas (Docker) no se ejecutan los Route::bind y el parámetro llega como texto (id o correo)
    public static function deRuta(mixed $valor): ?self
    {
        return $valor instanceof self ? $valor : self::firstWhere(is_numeric($valor) ? 'id' : 'email', $valor);
    }

    public function isAdmin(): bool
    {
        return $this->role_id === Role::where('name', 'admin')->first()?->id;
    }

    public function manuals()
    {
        return $this->hasMany(Manual::class);
    }
}
