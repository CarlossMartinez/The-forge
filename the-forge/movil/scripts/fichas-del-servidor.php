<?php

/**
 * Crea personajes al azar en el servidor de verdad (con una base de datos en memoria) y apunta cada petición y cómo
 * queda la ficha. Con eso, movil/tests/servidor.test.js comprueba que la aplicación móvil hace las mismas cuentas.
 *
 * Hay que volver a lanzarlo si cambian las reglas del servidor. Desde la carpeta the-forge, con back-forge ya instalado:
 *   php movil/scripts/fichas-del-servidor.php > movil/tests/servidor.json
 *   php movil/scripts/fichas-del-servidor.php 24 1 DBDD > movil/tests/servidor-dbdd.json
 * Los números son cuántos personajes y la semilla.
 */

use App\Models\User;
use Illuminate\Contracts\Console\Kernel as Consola;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;

foreach ([
    'APP_ENV' => 'testing', 'APP_KEY' => 'base64:' . base64_encode(str_repeat('x', 32)), 'DB_CONNECTION' => 'sqlite', 'DB_DATABASE' => ':memory:', 'DB_URL' => '',
    'CACHE_STORE' => 'array', 'SESSION_DRIVER' => 'array', 'QUEUE_CONNECTION' => 'sync', 'LOG_CHANNEL' => 'null',
] as $clave => $valor) {
    putenv("$clave=$valor");
    $_ENV[$clave] = $_SERVER[$clave] = $valor;
}
$raiz = __DIR__ . '/../../../back-forge';
require "$raiz/vendor/autoload.php";
$app = require "$raiz/bootstrap/app.php";
$app->make(Consola::class)->bootstrap();
$app->make(Consola::class)->call('migrate', ['--seed' => true, '--force' => true]);
$manual = $argv[3] ?? 'SRD_5E';
$apartado = $manual === 'DBDD' ? 'dragonball' : 'dnd';
// Solo el manual que lleva la aplicación
DB::table('manuals')->where('manual_code', '!=', $manual)->update(['is_active' => false]);
Sanctum::actingAs(User::create(['username' => 'yo', 'email' => 'yo@example.com', 'role_id' => 2]));

// Los mismos números que en la aplicación, que salen del nombre: ver idDe() en reglas/manual.js
DB::statement('PRAGMA foreign_keys = OFF');
$columnas = [];
foreach (DB::select("SELECT name FROM sqlite_master WHERE type = 'table'") as $t) {
    foreach (Schema::getColumnListing($t->name) as $columna) {
        $columnas[$columna][] = $t->name;
    }
}
foreach ([
    'clases' => ['clase', 'clase_id'], 'subclasses' => ['subclase', 'subclass_id'], 'races' => ['raza', 'race_id'], 'subraces' => ['subraza', 'subrace_id'],
    'backgrounds' => ['trasfondo', 'background_id'], 'feats' => ['dote', 'feat_id'], 'items' => ['objeto', 'item_id'], 'spells' => ['conjuro', 'spell_id'], 'passives' => ['rasgo', 'passive_id'],
] as $tabla => [$tipo, $columna]) {
    foreach (DB::table($tabla)->where('manual_code', $manual)->pluck('name', 'id') as $id => $nombre) {
        $nuevo = hexdec(hash('fnv1a32', "$tipo:$nombre"));
        DB::table($tabla)->where('id', $id)->update(['id' => $nuevo]);
        foreach ($columnas[$columna] ?? [] as $otra) {
            DB::table($otra)->where($columna, $id)->update([$columna => $nuevo]);
        }
    }
}

mt_srand((int) ($argv[2] ?? 1));
$pide = function (string $metodo, string $url, array $datos = []) use ($app) {
    $peticion = Request::create("/api$url", $metodo, $datos, [], [], ['HTTP_ACCEPT' => 'application/json']);
    $respuesta = $app->make(Kernel::class)->handle($peticion);
    $json = json_decode($respuesta->getContent(), true);
    if ($respuesta->getStatusCode() >= 500) {
        fwrite(STDERR, "$metodo $url: " . $respuesta->getContent() . "\n");
        exit(1);
    }

    return $respuesta->getStatusCode() < 300 ? $json : null;
};
$alguno = fn (array $lista) => $lista ? $lista[mt_rand(0, count($lista) - 1)] : null;
$varios = function (array $lista, int $n) {
    usort($lista, fn () => mt_rand(-1, 1));

    return array_slice($lista, 0, max(0, $n));
};

// Lo que se compara de cada personaje
$resumen = function (array $pj) {
    foreach ($pj['ficha']['conjuros'] as &$c) {
        unset($c['lista_id']);
    }
    foreach ($pj['ficha']['caracteristicas'] as &$c) {
        unset($c['id']);
    }

    return [
        ...array_intersect_key($pj, array_flip(['level', 'hp_max', 'hp_current', 'hp_temp', 'escalas', 'spell_slots', 'subclass_name', 'ficha'])),
        'spells'   => array_map(fn ($s) => [$s['id'], $s['is_prepared']], $pj['spells']),
        'items'    => array_map(fn ($o) => [$o['id'], $o['quantity'], $o['is_equipped'], $o['is_attuned']], $pj['items']),
        'feats'    => array_column($pj['feats'], 'id'),
        'passives' => array_column($pj['passives'], 'id'),
        ...($pj['poder'] ? ['poder' => $pj['poder']] : []),
    ];
};

$creacion = $pide('GET', '/creacion', ['apartado' => $apartado]);
$clases = $creacion['clases'];
$casos = [];

for ($n = 0; $n < (int) ($argv[1] ?? 24); $n++) {
    $clase = $clases[$n % count($clases)];
    $raza = $alguno($creacion['razas']);
    $subclase = $clase['subclass_level'] === 1 ? $alguno($clase['subclases']) : null;
    $equipo = array_map(fn ($o) => ['id' => $o['id'], 'cantidad' => mt_rand(1, 3), 'equipado' => (bool) mt_rand(0, 1)], $varios($creacion['objetos'], mt_rand(0, 6)));
    foreach (['Arma', 'Armadura'] as $tipo) {
        $o = $alguno(array_values(array_filter($creacion['objetos'], fn ($o) => str_starts_with($o['type'], $tipo) && !in_array($o['id'], array_column($equipo, 'id')))));
        $equipo[] = ['id' => $o['id'], 'cantidad' => 1, 'equipado' => true];
    }
    $cuerpo = [
        'name' => "Pj $n", 'clase_id' => $clase['id'], 'subclass_id' => $subclase['id'] ?? null, 'race_id' => $raza['id'],
        'subrace_id' => $alguno($raza['subrazas'])['id'] ?? null, 'background_id' => $alguno($creacion['trasfondos'])['id'],
        'suma_origen' => true, 'elecciones' => [], 'equipo' => $equipo,
        'stats' => array_map(fn ($s) => ['id' => $s['id'], 'value' => mt_rand(8, 17)], $creacion['caracteristicas']),
    ];
    // Lo que deja elegir: la vista previa lo dice. Se repite por si una elección abre otra
    for ($i = 0; $i < 2; $i++) {
        $ficha = $pide('POST', '/creacion/ficha', $cuerpo)['ficha'];
        foreach ($ficha['elecciones'] as $e) {
            $cuerpo['elecciones'][$e['clave']] ??= $varios(array_column($e['opciones'], 'id'), $e['cantidad']);
        }
    }
    $magia = $pide('GET', '/creacion/clase', ['clase_id' => $clase['id'], 'subclass_id' => $subclase['id'] ?? null])['hechizos'];
    if ($magia) {
        $de = fn (int $nivel) => array_column(array_filter($magia['opciones'], fn ($h) => min(1, $h['level']) === $nivel), 'id');
        $preparados = $ficha['conjuros'][0]['max_preparados'];
        $cuerpo['conjuros'] = [
            ...array_map(fn ($h) => ['id' => $h, 'preparado' => true], $varios($de(0), $magia['trucos'] ?? 0)),
            ...array_map(fn ($h, $i) => ['id' => $h, 'preparado' => $preparados === null || $i < $preparados], $elegidos = $varios($de(1), $magia['conjuros'] ?? $preparados), array_keys($elegidos)),
        ];
    }
    $pj = $pide('POST', '/characters', $cuerpo);
    if (!$pj) {
        fwrite(STDERR, "No se pudo crear el personaje $n\n");
        exit(1);
    }
    $ruta = "/characters/{$pj['id']}";

    $caso = ['crea' => ['elecciones' => (object) $cuerpo['elecciones']] + $cuerpo, 'creado' => $resumen($pj), 'pasos' => []];
    // Un paso: lo que se pide y si el servidor lo acepta
    $paso = function (string $metodo, string $url, array $datos) use (&$caso, &$pj, $pide, $ruta) {
        $res = $pide($metodo, $ruta . $url, $datos);
        $caso['pasos'][] = [strtolower($metodo), $url, $datos, $res !== null];
        $pj = $res['character'] ?? $pj;
    };

    $hasta = $n % 4 === 3 ? 20 : mt_rand(2, 14);
    while ($pj['level'] < $hasta) {
        $opciones = $pide('GET', "$ruta/level-up");
        $posibles = array_values(array_filter($opciones['clases'], fn ($c) => $c['disponible']));
        $sube = mt_rand(0, 3) ? $opciones['clase']['id'] : $alguno($posibles)['id'];
        $opciones = $pide('GET', "$ruta/level-up", ['clase_id' => $sube]);
        $sub = $alguno($opciones['subclase']['opciones'])['id'] ?? null;
        if ($sub) {
            $opciones = $pide('GET', "$ruta/level-up", ['clase_id' => $sube, 'subclass_id' => $sub]);
        }
        $puntos = [];
        $dote = null;
        if ($opciones['mejora']['elegir']) {
            $margen = array_filter($opciones['mejora']['caracteristicas'], fn ($s) => $s['value'] < 20);
            if ($opciones['mejora']['dotes'] && !mt_rand(0, 5)) {
                $dote = $alguno($opciones['mejora']['dotes'])['id'];
            } else {
                foreach ($varios($margen, 2) as $s) {
                    $puntos[] = ['id' => $s['id'], 'puntos' => 1];
                }
            }
        }
        $h = $opciones['hechizos'];
        $olvidado = $h && mt_rand(0, 2) === 0 ? $alguno($h['cambiables'])['id'] ?? null : null;
        $aprende = [];
        if ($h) {
            $de = fn (int $nivel) => array_column(array_filter($h['opciones'], fn ($s) => min(1, $s['level']) === $nivel), 'id');
            $aprende = [...$varios($de(0), $h['trucos'] ?? 0), ...$varios($de(1), ($h['conjuros'] ?? 1) + ($olvidado ? 1 : 0))];
        }
        $metodoPG = $alguno(['media', 'dado']);
        $paso('POST', '/level-up', [
            'nivel' => $opciones['nivel_nuevo'], 'clase_id' => $sube, 'subclass_id' => $sub,
            'hp_metodo' => $metodoPG, 'hp_tirada' => $metodoPG === 'dado' ? mt_rand(1, $opciones['clase']['hit_die']) : null,
            'hechizos' => $aprende, 'hechizo_olvidado' => $olvidado,
            'mejora' => $dote ? ['feat_id' => $dote] : ($puntos ? ['caracteristicas' => $puntos] : null),
        ]);
        if (!end($caso['pasos'])[3]) {
            break;
        }

        foreach ($pj['ficha']['elecciones'] as $e) {
            if ($e['pendientes'] && $e['cantidad']) {
                $elegido = $varios(array_column($e['opciones'], 'id'), $e['cantidad']);
                $paso('PUT', '/elecciones', ['clave' => $e['clave'], 'elegido' => $elegido]);
            }
        }
        if (!mt_rand(0, 2)) {
            $o = $alguno($creacion['objetos'])['id'];
            $paso('POST', '/objetos', ['item_id' => $o]);
            foreach (['equipado', 'sintonizado'] as $que) {
                $o = $alguno($pj['items'])['id'];
                $cambio = [$que => (bool) mt_rand(0, 2)];
                $paso('PUT', "/objetos/$o", $cambio);
            }
        }
        if (!mt_rand(0, 2)) {
            $s = $alguno($pide('GET', "/Compedium/spells/manual/$manual")['spells'] ?? $h['opciones'] ?? [])['id'] ?? null;
            if ($s) {
                $paso('POST', '/conjuros', ['spell_id' => $s]);
            }
        }
        foreach ($varios($pj['spells'], 2) as $s) {
            $cambio = ['preparado' => (bool) mt_rand(0, 3)];
            $paso('PUT', "/conjuros/{$s['id']}", $cambio);
        }
        if ($pj['spell_slots'] && mt_rand(0, 1)) {
            $datos = ['nivel' => mt_rand(1, count($pj['spell_slots'])), 'cambio' => 1];
            $paso('POST', '/espacios', $datos);
        }
        if (!mt_rand(0, 4)) {
            $r = $alguno($creacion['razas']);
            $paso('PUT', '', [
                'race_id' => $r['id'], 'subrace_id' => $alguno($r['subrazas'])['id'] ?? null,
                'hp_current' => mt_rand(0, $pj['ficha']['hp_max']), 'suma_origen' => (bool) mt_rand(0, 3),
            ]);
        }
        if ($pj['poder']) {
            $p = $pj['poder'];
            $paso('PUT', '/poder', ['accion' => 'entrena', 'puntos' => mt_rand(1, 12)]);
            $paso('PUT', '/poder', ['accion' => 'gasta', 'puntos' => mt_rand(-2, 4)]);
            $paso('PUT', '/poder', ['accion' => 'arte', 'arte' => $alguno($p['artes'])['name'], 'cambio' => $alguno([1, -1])]);
            $paso('PUT', '/poder', ['accion' => 'alma', 'conjuro' => $alguno($h['opciones'] ?? $pj['spells'])['id']]);
            $t = $alguno($p['transformaciones']);
            $paso('PUT', '/poder', ['accion' => 'aprende', 'id' => $t['id'], 'nivel' => $alguno($t['clases'])['nivel']]);
            $t = $alguno($pj['poder']['transformaciones']);
            // Las que dan puntos de golpe temporales tiran un dado: aquí no se podrían comparar
            if ($t['temporales'] ?? null) {
                continue;
            }
            $paso('PUT', '/poder', ['accion' => 'transforma', 'id' => $t['id'], 'nivel' => $alguno($t['clases'])['nivel'], 'puntos' => mt_rand(1, 6)]);
        }
        if (!mt_rand(0, 5)) {
            $paso('POST', '/descanso', ['tipo' => 'largo']);
        }
    }
    $caso['final'] = $resumen($pj);
    $casos[] = $caso;
}

echo "[\n" . implode(",\n", array_map(fn ($c) => json_encode($c, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), $casos)) . "\n]\n";
