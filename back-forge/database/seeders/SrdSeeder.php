<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

/**
 * ? Reglas básicas de D&D 5e (SRD 5.1, CC-BY-4.0) en español: public/Data/srd/srd_5e.json.
 * ? Se puede lanzar las veces que haga falta: actualiza lo que ya existe en vez de repetirlo.
 * ? php artisan db:seed --class=SrdSeeder
 */
class SrdSeeder extends Seeder
{
    protected string $archivo = 'Data/srd/srd_5e.json';

    protected string $sistema = 'DnD 5e';

    protected string $tipo = 'Oficial';

    private string $manual;

    public function run(): void
    {
        $datos = json_decode(File::get(public_path($this->archivo)), true, flags: JSON_THROW_ON_ERROR);
        $duenio = DB::table('users')->where('role_id', 1)->min('id') ?? DB::table('users')->min('id');
        if (!$duenio) {
            $this->command?->warn('No hay usuarios: el manual necesita un dueño.');

            return;
        }

        DB::transaction(function () use ($datos, $duenio) {
            $this->manual = $datos['manual']['manual_code'];
            $this->guarda('manuals', ['manual_code' => $this->manual], [
                'name' => $datos['manual']['name'], 'description' => $datos['manual']['description'],
                'system' => $this->sistema, 'manual_type' => $this->tipo, 'user_id' => $duenio,
                'datos' => $this->datosDelManual($datos),
            ]);

            $clases = [];
            foreach ($datos['clases'] as $clase) {
                $id = $clases[$clase['name']] = $this->contenido('clases', $clase, [
                    'hit_die' => $clase['hit_die'], 'spellcaster' => $clase['progression']['caster'] !== null,
                    'spellcasting_ability' => $clase['spellcasting_ability'], 'progression' => json_encode($clase['progression']),
                ]);
                $this->rasgos('clase', $id, $clase['rasgos']);
            }

            $conjuros = [];
            foreach ($datos['conjuros'] as $conjuro) {
                $id = $conjuros[$conjuro['name']] = $this->contenido('spells', $conjuro, [
                    ...array_diff_key($conjuro, ['clases' => 0, 'propio' => 0]),
                    'datos' => isset($conjuro['datos']) ? json_encode($conjuro['datos']) : null,
                ]);
                $this->enlaza('clase_spell', array_map(fn ($c) => ['clase_id' => $clases[$c], 'spell_id' => $id], $conjuro['clases']));
            }

            foreach ($datos['clases'] as $clase) {
                foreach ($clase['subclases'] as $subclase) {
                    $id = $this->contenido('subclasses', $subclase, ['clase_id' => $clases[$clase['name']]]);
                    $this->rasgos('subclass', $id, $subclase['rasgos']);
                    $this->enlaza('subclass_spell', array_map(fn ($c) => ['subclass_id' => $id, 'spell_id' => $conjuros[$c]], $subclase['conjuros']));
                }
            }

            foreach ($datos['razas'] as $raza) {
                $id = $this->contenido('races', $raza, ['datos' => isset($raza['datos']) ? json_encode($raza['datos']) : null]);
                $this->rasgos('race', $id, $raza['rasgos']);
                foreach ($raza['subrazas'] as $subraza) {
                    $this->rasgos('subrace', $this->contenido('subraces', $subraza, ['race_id' => $id]), $subraza['rasgos']);
                }
            }

            foreach ($datos['trasfondos'] as $t) {
                $this->contenido('backgrounds', $t, ['datos' => json_encode(array_intersect_key($t, ['equipo' => 0, 'oro' => 0, 'rasgos' => 0]))]);
            }
            foreach ($datos['dotes'] as $dote) {
                $this->contenido('feats', $dote, ['requisito' => isset($dote['requisito']) ? json_encode($dote['requisito']) : null]);
            }
            foreach ($datos['objetos'] as $o) {
                $this->contenido('items', $o, [
                    'type' => $o['type'], 'rarity' => $o['rarity'], 'weight' => $o['weight'], 'value' => $o['value'],
                    'datos' => $o['datos'] ? json_encode($o['datos']) : null,
                ]);
            }

            $this->completaManualDeEjemplo($datos);
        });
    }

    /**
     * ? Lo que no es de ninguna tabla. propios son los conjuros y objetos que no vienen de las reglas básicas.
     */
    private function datosDelManual(array $datos): ?string
    {
        if (!isset($datos['poder'])) {
            return null;
        }
        $propios = fn (string $grupo) => collect($datos[$grupo])->where('propio', true)->pluck('name');

        return json_encode([
            ...array_intersect_key($datos, array_flip(['version', 'idiomas', 'poder', 'transformaciones', 'facciones'])),
            'propios' => ['conjuros' => $propios('conjuros'), 'objetos' => $propios('objetos')],
        ]);
    }

    // El manual de ejemplo en inglés trae los nombres, pero no lo que cada raza o clase cambia en la ficha
    private function completaManualDeEjemplo(array $datos): void
    {
        $porNombre = collect([...$datos['razas'], ...collect($datos['razas'])->pluck('subrazas')->flatten(1), ...$datos['clases']])->keyBy('name');
        foreach (['races' => 'razas', 'subraces' => 'razas', 'clases' => 'clases'] as $tabla => $grupo) {
            foreach ($datos['equivalencias'][$grupo] ?? [] as $ingles => $nombre) {
                DB::table($tabla)->where(['manual_code' => 'PHB_5E', 'name' => $ingles])->whereNull('modificadores')
                    ->update(['modificadores' => json_encode($porNombre[$nombre]['modificadores'])]);
            }
        }
    }

    private function contenido(string $tabla, array $fila, array $extra = []): int
    {
        return $this->guarda($tabla, ['name' => $fila['name'], 'manual_code' => $this->manual], [
            'description' => $fila['description'],
            ...(array_key_exists('modificadores', $fila) ? ['modificadores' => json_encode($fila['modificadores'])] : []),
            ...$extra,
        ])->id;
    }

    private function guarda(string $tabla, array $clave, array $valores): object
    {
        DB::table($tabla)->updateOrInsert($clave, fn (bool $existe) => [
            ...$valores, 'updated_at' => now(), ...($existe ? [] : ['created_at' => now()]),
        ]);

        return DB::table($tabla)->where($clave)->first();
    }

    // Las clases y subclases dan rasgos [nivel, nombre, descripción]; las razas, [nombre, descripción]
    private function rasgos(string $duenio, int $id, array $rasgos): void
    {
        $filas = [];
        foreach ($rasgos as $rasgo) {
            $nivel = is_int($rasgo[0]) ? array_shift($rasgo) : 1;
            [$nombre, $descripcion] = $rasgo;
            $pasiva = $this->contenido('passives', ['name' => $nombre, 'description' => $descripcion]);
            $filas[] = ["{$duenio}_id" => $id, 'passive_id' => $pasiva, ...($duenio === 'race' ? [] : ['level_required' => $nivel])];
        }
        $this->enlaza("{$duenio}_passive", $filas);
    }

    private function enlaza(string $tabla, array $filas): void
    {
        foreach ($filas as $fila) {
            $clave = array_diff_key($fila, ['level_required' => 0]);
            DB::table($tabla)->updateOrInsert($clave, $fila);
        }
    }
}
