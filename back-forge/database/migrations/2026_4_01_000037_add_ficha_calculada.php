<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Todo lo que puede cambiar números de la ficha (ver App\Support\Modificadores)
    private const CON_MODIFICADORES = ['races', 'subraces', 'backgrounds', 'clases', 'subclasses', 'feats', 'items', 'passives'];

    // Las descripciones de las reglas no caben en 1000 caracteres
    private const DESCRIPCION_LARGA = ['races', 'subraces', 'backgrounds', 'clases', 'subclasses', 'feats', 'items', 'passives', 'spells'];

    public function up(): void
    {
        foreach (self::CON_MODIFICADORES as $tabla) {
            Schema::table($tabla, fn (Blueprint $table) => $table->json('modificadores')->nullable());
        }
        foreach (self::DESCRIPCION_LARGA as $tabla) {
            Schema::table($tabla, fn (Blueprint $table) => $table->text('description')->change());
        }

        // Con qué se empieza: {"equipo": {"nombre": cantidad}, "oro": 15}
        Schema::table('backgrounds', fn (Blueprint $table) => $table->json('datos')->nullable());

        Schema::table('spells', function (Blueprint $table) {
            $table->string('name', 80)->change();
            $table->string('casting_time', 255)->change();
            $table->string('duration', 100)->change();
            $table->string('range', 100)->change();
            $table->text('components')->change();
        });
        Schema::table('items', function (Blueprint $table) {
            $table->string('name', 80)->change();
            // Daño, propiedades o CA base: ver Item::$casts
            $table->json('datos')->nullable();
        });

        Schema::table('characters', function (Blueprint $table) {
            // ? Los personajes anteriores ya llevan los bonos de raza sumados a mano en sus características
            $table->boolean('suma_origen')->default(false);
            $table->integer('ac_manual')->nullable();
            $table->boolean('inspiracion')->default(false);
            foreach (['elecciones', 'detalles', 'monedas', 'estados', 'salvaciones_muerte', 'dados_golpe_gastados', 'recursos_gastados'] as $columna) {
                $table->json($columna)->nullable();
            }
            $table->string('token_compartir', 40)->nullable()->unique();
        });
    }

    public function down(): void
    {
        Schema::table('characters', function (Blueprint $table) {
            $table->dropUnique(['token_compartir']);
            $table->dropColumn([
                'suma_origen', 'ac_manual', 'inspiracion', 'elecciones', 'detalles', 'monedas', 'estados',
                'salvaciones_muerte', 'dados_golpe_gastados', 'recursos_gastados', 'token_compartir',
            ]);
        });
        Schema::table('items', fn (Blueprint $table) => $table->dropColumn('datos'));
        Schema::table('backgrounds', fn (Blueprint $table) => $table->dropColumn('datos'));
        foreach (self::CON_MODIFICADORES as $tabla) {
            Schema::table($tabla, fn (Blueprint $table) => $table->dropColumn('modificadores'));
        }
        // Los textos se quedan largos: acortarlos perdería contenido
    }
};
