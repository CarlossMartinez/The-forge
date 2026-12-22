<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

/**
 * ? Carga las reglas de nivel y los rasgos de las clases que ya existen. Se puede repetir sin duplicar nada.
 */
class ProgresionSeeder extends Seeder
{
    public function run(): void
    {
        foreach (File::files(public_path('Data/progresion')) as $file) {
            $data = json_decode(File::get($file), true, flags: JSON_THROW_ON_ERROR);
            $manual = $data['manual_code'];

            foreach ($data['clases'] as $clase) {
                $claseId = $this->id('clases', $clase['name'], $manual);
                if (!$claseId) {
                    continue;
                }

                DB::table('clases')->where('id', $claseId)->update(['progression' => json_encode($clase['progression'])]);
                $this->rasgos('clase_passive', 'clase_id', $claseId, $clase['rasgos'], $manual);

                foreach ($clase['subclases'] ?? [] as $subclase) {
                    $subclaseId = $this->id('subclasses', $subclase['name'], $manual);
                    if (!$subclaseId) {
                        continue;
                    }

                    if (isset($subclase['progression'])) {
                        $reglas = $subclase['progression'];
                        // En el JSON la lista de conjuros va por nombre de clase; en la BD, por id
                        $reglas['spell_list'] = $this->id('clases', $reglas['spell_list'], $manual);
                        DB::table('subclasses')->where('id', $subclaseId)->update(['progression' => json_encode($reglas)]);
                    }
                    $this->rasgos('subclass_passive', 'subclass_id', $subclaseId, $subclase['rasgos'], $manual);
                }
            }
        }
    }

    private function id(string $tabla, string $nombre, string $manual): ?int
    {
        return DB::table($tabla)->where('name', $nombre)->where('manual_code', $manual)->value('id');
    }

    // Cada rasgo es [nivel, nombre, descripción]
    private function rasgos(string $pivote, string $columna, int $id, array $rasgos, string $manual): void
    {
        foreach ($rasgos as [$nivel, $nombre, $descripcion]) {
            $pasivaId = $this->id('passives', $nombre, $manual) ?? DB::table('passives')->insertGetId([
                'name' => $nombre,
                'description' => $descripcion,
                'manual_code' => $manual,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            if (!DB::table($pivote)->where($columna, $id)->where('passive_id', $pasivaId)->exists()) {
                DB::table($pivote)->insert([$columna => $id, 'passive_id' => $pasivaId, 'level_required' => $nivel]);
            }
        }
    }
}
