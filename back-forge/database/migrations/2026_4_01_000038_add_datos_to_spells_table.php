<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Ataque, salvación y dados de cada conjuro (ver App\Support\TiradaDeConjuro)
    public function up(): void
    {
        Schema::table('spells', fn (Blueprint $table) => $table->json('datos')->nullable());

        // Donde las reglas básicas ya estaban sembradas los seeders no se repiten: se rellenan aquí
        $archivo = public_path('Data/srd/srd_5e.json');
        if (!File::exists($archivo) || !DB::table('spells')->where('manual_code', 'SRD_5E')->exists()) {
            return;
        }
        foreach (json_decode(File::get($archivo), true)['conjuros'] ?? [] as $conjuro) {
            if (isset($conjuro['datos'])) {
                DB::table('spells')->where(['manual_code' => 'SRD_5E', 'name' => $conjuro['name']])
                    ->update(['datos' => json_encode($conjuro['datos'])]);
            }
        }
    }

    public function down(): void
    {
        Schema::table('spells', fn (Blueprint $table) => $table->dropColumn('datos'));
    }
};
