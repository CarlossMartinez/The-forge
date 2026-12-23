<?php

namespace Database\Seeders;

use App\Models\Character;
use Illuminate\Database\Seeder;

/**
 * ? Va el último: apunta a cada personaje los manuales de todo lo que usa.
 */
class Character_ManualSeeder extends Seeder
{
    public function run(): void
    {
        Character::all()->each(fn (Character $character) => $character->sincronizaManuales());
    }
}
