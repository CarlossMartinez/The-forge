<?php

namespace Database\Seeders;

use App\Models\Manual;

/**
 * ? El manual de Dragon Ball en español: public/Data/dbdd/dbdd.json. Lo crea «npm run manual» (the-forge/movil/scripts).
 * ? Se puede lanzar las veces que haga falta: actualiza lo que ya existe en vez de repetirlo.
 * ? php artisan db:seed --class=DbddSeeder
 */
class DbddSeeder extends SrdSeeder
{
    protected string $archivo = 'Data/dbdd/dbdd.json';

    protected string $sistema = Manual::DRAGON_BALL;

    // Es una adaptación hecha por aficionados
    protected string $tipo = 'Hombrew';
}
