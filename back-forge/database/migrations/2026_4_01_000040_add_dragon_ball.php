<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * ? Lo que necesita el apartado de Dragon Ball. Todo es opcional: lo que ya existe se queda como estaba.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Lo que es del manual entero: idiomas, Puntos de Batalla, transformaciones y facciones (ver App\Support\ManualDragonBall)
        Schema::table('manuals', fn (Blueprint $table) => $table->json('datos')->nullable());
        // Con qué empieza ese origen, igual que en backgrounds
        Schema::table('races', fn (Blueprint $table) => $table->json('datos')->nullable());
        // {"origen": ["Saiyan"], "WIS": 13}
        Schema::table('feats', fn (Blueprint $table) => $table->json('requisito')->nullable());
        // Los Puntos de Batalla, las artes y las transformaciones del personaje (ver App\Services\PoderDeBatalla)
        Schema::table('characters', fn (Blueprint $table) => $table->json('poder')->nullable());
    }

    public function down(): void
    {
        Schema::table('characters', fn (Blueprint $table) => $table->dropColumn('poder'));
        Schema::table('feats', fn (Blueprint $table) => $table->dropColumn('requisito'));
        Schema::table('races', fn (Blueprint $table) => $table->dropColumn('datos'));
        Schema::table('manuals', fn (Blueprint $table) => $table->dropColumn('datos'));
    }
};
