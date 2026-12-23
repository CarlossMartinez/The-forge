<?php

use Database\Seeders\ProgresionSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * ? Reglas de subida de nivel de cada clase y subclase (ver Clase::reglas). Es opcional: una clase
     * ? sin progression usa los valores habituales de D&D 5e.
     */
    public function up(): void
    {
        Schema::table('clases', fn (Blueprint $table) => $table->json('progression')->nullable());
        Schema::table('subclasses', fn (Blueprint $table) => $table->json('progression')->nullable());
        Schema::table('subclass_passive', fn (Blueprint $table) => $table->integer('level_required')->default(1));

        // En una base de datos ya poblada los seeders no se vuelven a ejecutar. En una vacía esto no hace nada.
        (new ProgresionSeeder)->run();
    }

    // Los rasgos añadidos no se borran: puede haber personajes que ya los tengan
    public function down(): void
    {
        Schema::table('clases', fn (Blueprint $table) => $table->dropColumn('progression'));
        Schema::table('subclasses', fn (Blueprint $table) => $table->dropColumn('progression'));
        Schema::table('subclass_passive', fn (Blueprint $table) => $table->dropColumn('level_required'));
    }
};
