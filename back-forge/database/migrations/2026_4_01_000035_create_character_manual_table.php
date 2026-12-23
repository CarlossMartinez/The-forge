<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * ? Un personaje puede usar varios manuales. characters.manual_code se conserva como manual principal.
     */
    public function up(): void
    {
        Schema::create('character_manual', function (Blueprint $table) {
            $table->foreignId('character_id')->constrained('characters')->onUpdate('cascade')->onDelete('cascade');
            $table->string('manual_code');
            $table->foreign('manual_code')
                ->references('manual_code')
                ->on('manuals')
                ->onUpdate('restrict')
                ->onDelete('restrict');
            $table->primary(['character_id', 'manual_code']);
        });

        // Personajes que ya existen: su manual y los de todo lo que ya usan
        $anadir = fn ($consulta) => DB::table('character_manual')
            ->insertOrIgnoreUsing(['character_id', 'manual_code'], $consulta);

        $anadir(DB::table('characters')->select('id', 'manual_code'));

        foreach (['race_id' => 'races', 'subrace_id' => 'subraces', 'background_id' => 'backgrounds'] as $columna => $tabla) {
            $anadir(DB::table('characters')
                ->join($tabla, "$tabla.id", '=', "characters.$columna")
                ->select('characters.id', "$tabla.manual_code")->distinct());
        }

        $pivotes = [
            ['character_clase', 'clase_id', 'clases'],
            ['character_clase', 'subclass_id', 'subclasses'],
            ['character_item', 'item_id', 'items'],
            ['character_spell', 'spell_id', 'spells'],
            ['character_feat', 'feat_id', 'feats'],
            ['character_passive', 'passive_id', 'passives'],
            ['character_proeficiencie', 'proeficiencie_id', 'proeficiencies'],
        ];

        foreach ($pivotes as [$pivote, $columna, $tabla]) {
            $anadir(DB::table($pivote)
                ->join($tabla, "$tabla.id", '=', "$pivote.$columna")
                ->select("$pivote.character_id", "$tabla.manual_code")->distinct());
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('character_manual');
    }
};
