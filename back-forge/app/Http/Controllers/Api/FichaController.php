<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CharacterResource;
use App\Models\Character;
use App\Models\Item;
use App\Models\Spell;
use App\Rules\ElementoUsable;
use App\Services\FichaCalculada;
use App\Services\SubidaDeNivel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * ? Lo que cambia en la ficha durante la partida. Todo devuelve la ficha entera ya recalculada.
 */
class FichaController extends Controller
{
    public function elecciones(Request $request, $id)
    {
        $datos = $request->validate([
            'clave'     => 'required|string|max:100',
            'elegido'   => 'present|array|max:20',
            'elegido.*' => 'string|distinct|max:100',
        ]);

        return $this->cambia($request, $id, function (Character $pj) use ($datos) {
            $eleccion = (new FichaCalculada($pj))->eleccion($datos['clave']);
            if (!$eleccion) {
                $this->falla('clave', 'Este personaje no tiene esa elección.');
            }
            if (count($datos['elegido']) > $eleccion['cantidad']) {
                $this->falla('elegido', "Puedes elegir {$eleccion['cantidad']} como máximo.");
            }
            if (array_diff($datos['elegido'], array_column($eleccion['opciones'], 'id'))) {
                $this->falla('elegido', 'Has elegido algo que no está entre las opciones.');
            }
            $pj->conservandoPG(fn () => $pj->update([
                'elecciones' => [...($pj->elecciones ?? []), $datos['clave'] => $datos['elegido']],
            ]));
        });
    }

    public function descanso(Request $request, $id)
    {
        $datos = $request->validate([
            'tipo'  => 'required|in:corto,largo',
            // clase_id => dados de golpe que gasta (solo en el corto)
            'dados'   => 'nullable|array',
            'dados.*' => 'integer|min:0|max:20',
        ]);

        $recuperado = 0;
        $respuesta = $this->cambia($request, $id, function (Character $pj) use ($datos, &$recuperado) {
            $ficha = new FichaCalculada($pj);
            $calculo = $ficha->datos();
            $dados = collect($ficha->dadosDeGolpe())->keyBy('id');
            $gastados = $dados->map(fn ($d) => $d['gastados']);
            $largo = $datos['tipo'] === 'largo';
            $recursos = collect($calculo['recursos']);

            if ($largo) {
                $recuperado = $calculo['hp_max'] - $pj->hp_current;
                // Se recupera la mitad de los dados de golpe (mínimo uno)
                $quedan = max(1, intdiv($dados->sum('total'), 2));
                foreach ($gastados as $clase => $n) {
                    $devueltos = min($n, $quedan);
                    $gastados[$clase] = $n - $devueltos;
                    $quedan -= $devueltos;
                }
                DB::table('spell_slots')->where('character_id', $pj->id)->update(['slots_used' => 0]);
                $pj->estados = [
                    'lista' => $pj->estados['lista'] ?? [],
                    'agotamiento' => max(0, ($pj->estados['agotamiento'] ?? 0) - 1),
                ];
                $pj->hp_temp = 0;
                $ficha->poder?->descansa();
            } else {
                foreach ($datos['dados'] ?? [] as $clase => $cantidad) {
                    $dado = $dados[$clase] ?? $this->falla('dados', 'Ese dado de golpe no es de una clase del personaje.');
                    if ($cantidad > $dado['total'] - $dado['gastados']) {
                        $this->falla('dados', "No te quedan tantos dados de golpe de {$dado['clase']}.");
                    }
                    for ($i = 0; $i < $cantidad; $i++) {
                        $recuperado += max(0, random_int(1, $dado['dado']) + $ficha->mod('CON'));
                    }
                    $gastados[$clase] += $cantidad;
                }
                $recuperado = min($recuperado, $calculo['hp_max'] - $pj->hp_current);
            }

            $recuperado = max(0, $recuperado);
            $pj->hp_current += $recuperado;
            if ($pj->hp_current > 0) {
                $pj->salvaciones_muerte = ['exitos' => 0, 'fallos' => 0];
            }
            $pj->dados_golpe_gastados = $gastados->all();
            $pj->recursos_gastados = $recursos
                ->reject(fn ($r) => $largo || $r['recupera'] === 'corto')
                ->mapWithKeys(fn ($r) => [$r['nombre'] => $r['gastados']])->all();
            $pj->save();
        });

        return $respuesta->setData([...$respuesta->getData(true), 'recuperado' => $recuperado]);
    }

    // Gasta (cambio 1) o devuelve (cambio -1) un espacio de conjuro
    public function espacios(Request $request, $id)
    {
        $datos = $request->validate(['nivel' => 'required|integer|min:1|max:9', 'cambio' => 'required|integer|in:1,-1']);

        return $this->cambia($request, $id, function (Character $pj) use ($datos) {
            $total = $pj->espaciosDeConjuro()[$datos['nivel']] ?? 0;
            $clave = ['character_id' => $pj->id, 'spell_level' => $datos['nivel']];
            $usados = (int) DB::table('spell_slots')->where($clave)->value('slots_used') + $datos['cambio'];
            if ($usados > $total) {
                $this->falla('nivel', "No te quedan espacios de nivel {$datos['nivel']}.");
            }
            DB::table('spell_slots')->updateOrInsert($clave, ['slots_used' => max(0, $usados)]);
        });
    }

    public function anadeObjeto(Request $request, $id)
    {
        $datos = $request->validate([
            'item_id'  => ['bail', 'required', 'integer', 'exists:items,id', $this->usable($request, $id, Item::class)],
            'cantidad' => 'sometimes|integer|min:1|max:9999',
        ]);

        return $this->cambia($request, $id, function (Character $pj) use ($datos) {
            $cantidad = $datos['cantidad'] ?? 1;
            $ya = $pj->items->find($datos['item_id']);
            $ya ? $pj->items()->updateExistingPivot($ya->id, ['quantity' => $ya->pivot->quantity + $cantidad])
                : $pj->items()->attach($datos['item_id'], ['quantity' => $cantidad]);
            $pj->sincronizaManuales();
        });
    }

    public function cambiaObjeto(Request $request, $id, $objeto)
    {
        $datos = $request->validate([
            'cantidad'    => 'sometimes|integer|min:1|max:9999',
            'equipado'    => 'sometimes|boolean',
            'sintonizado' => 'sometimes|boolean',
        ]);

        return $this->cambia($request, $id, function (Character $pj) use ($datos, $objeto) {
            $item = $pj->items->find($objeto) ?? abort(404, 'El personaje no tiene ese objeto');
            if (!empty($datos['sintonizado']) && !$item->pivot->is_attuned && $pj->items->where('pivot.is_attuned', true)->count() >= 3) {
                $this->falla('sintonizado', 'Solo puedes sintonizar tres objetos a la vez.');
            }
            // Solo se lleva puesta una armadura y un escudo: el que se equipa sustituye al otro
            $tipo = $item->datos['armadura'] ?? null;
            if (!empty($datos['equipado']) && $tipo) {
                foreach ($pj->items as $otro) {
                    $suTipo = $otro->datos['armadura'] ?? null;
                    if ($suTipo && $otro->id !== $item->id && ($suTipo === 'escudo') === ($tipo === 'escudo')) {
                        $pj->items()->updateExistingPivot($otro->id, ['is_equipped' => false]);
                    }
                }
            }
            $columnas = ['cantidad' => 'quantity', 'equipado' => 'is_equipped', 'sintonizado' => 'is_attuned'];
            if ($datos) {
                $pj->items()->updateExistingPivot($item->id, collect($datos)->mapWithKeys(fn ($v, $k) => [$columnas[$k] => $v])->all());
            }
        });
    }

    public function quitaObjeto(Request $request, $id, $objeto)
    {
        return $this->cambia($request, $id, fn (Character $pj) => $pj->items()->detach($objeto));
    }

    public function conjurosDisponibles(Request $request, $id)
    {
        return response()->json((new SubidaDeNivel($this->busca($request, $id), $request->user()))->conjurosDisponibles());
    }

    // Permite cualquier conjuro de un manual usable: hay rasgos y objetos que dan conjuros de otras clases
    public function anadeConjuro(Request $request, $id)
    {
        $datos = $request->validate([
            'spell_id' => ['bail', 'required', 'integer', 'exists:spells,id', $this->usable($request, $id, Spell::class)],
        ]);

        return $this->cambia($request, $id, function (Character $pj) use ($datos) {
            $prepara = collect((new FichaCalculada($pj))->datos()['conjuros'])->contains('prepara', true);
            $truco = (int) Spell::find($datos['spell_id'])->level === 0;
            $pj->spells()->syncWithoutDetaching([$datos['spell_id'] => ['is_prepared' => $truco || !$prepara]]);
            $pj->sincronizaManuales();
        });
    }

    public function preparaConjuro(Request $request, $id, $conjuro)
    {
        $datos = $request->validate(['preparado' => 'required|boolean']);

        return $this->cambia($request, $id, function (Character $pj) use ($datos, $conjuro) {
            abort_unless($pj->spells->contains('id', $conjuro), 404, 'El personaje no tiene ese conjuro');
            $pj->spells()->updateExistingPivot($conjuro, ['is_prepared' => $datos['preparado']]);
            // Quitar siempre se puede, aunque siga pasado (p. ej. si le ha bajado la característica)
            if ($datos['preparado']) {
                $pj->compruebaPreparados("conjuros.$conjuro");
            }
        });
    }

    public function quitaConjuro(Request $request, $id, $conjuro)
    {
        return $this->cambia($request, $id, fn (Character $pj) => $pj->spells()->detach($conjuro));
    }

    /**
     * ? Puntos de Batalla, artes y transformaciones. Al acabar una transformación devuelve también la prueba de estrés.
     */
    public function poder(Request $request, $id)
    {
        $datos = $request->validate([
            'accion'  => 'required|in:gasta,entrena,nivel,arte,alma,aprende,transforma,termina',
            'puntos'  => 'required_if:accion,gasta,entrena|integer|min:-1000|max:1000',
            'valor'   => 'nullable|integer|min:0|max:999999999999',
            'arte'    => 'required_if:accion,arte|string|max:50',
            'cambio'  => 'required_if:accion,arte|integer|in:1,-1',
            'conjuro' => 'required_if:accion,alma|integer',
            'quita'   => 'sometimes|boolean',
            'id'      => 'required_if:accion,aprende,transforma,termina|integer',
            'nivel'   => 'required_if:accion,aprende,transforma|integer|min:0|max:3',
        ]);

        $extra = [];
        $respuesta = $this->cambia($request, $id, function (Character $pj) use ($datos, &$extra) {
            $poder = (new FichaCalculada($pj))->poder ?? $this->falla('poder', 'Este personaje no es de Dragon Ball.');
            $pj->conservandoPG(function () use ($pj, $poder, $datos, &$extra) {
                $extra = $poder->cambia($datos['accion'], $datos);
                $pj->save();
            });
        });

        return $respuesta->setData([...$respuesta->getData(true), ...$extra]);
    }

    public function duplica(Request $request, $id)
    {
        $original = $this->busca($request, $id);

        $copia = DB::transaction(function () use ($request, $original) {
            $copia = $original->replicate(['token_compartir']);
            $copia->name = Str::limit($original->name, 42, '') . ' (copia)';
            $copia->user_id = $request->user()->id;
            $copia->save();

            foreach ([
                'character_clase', 'character_stat', 'character_item', 'character_spell', 'character_feat',
                'character_passive', 'character_proeficiencie', 'character_manual', 'spell_slots',
            ] as $tabla) {
                $filas = DB::table($tabla)->where('character_id', $original->id)->get();
                DB::table($tabla)->insert($filas->map(function ($fila) use ($copia) {
                    $fila = (array) $fila;
                    unset($fila['id']);

                    return [...$fila, 'character_id' => $copia->id];
                })->all());
            }

            return $copia;
        });

        return response()->json(['character' => new CharacterResource($copia->fresh(Character::FICHA))], 201);
    }

    public function comparte(Request $request, $id)
    {
        $pj = $this->busca($request, $id);
        if (!$pj->token_compartir) {
            $pj->forceFill(['token_compartir' => Str::random(40)])->save();
        }

        return response()->json(['token' => $pj->token_compartir]);
    }

    public function dejaDeCompartir(Request $request, $id)
    {
        $this->busca($request, $id)->forceFill(['token_compartir' => null])->save();

        return response()->json(['token' => null]);
    }

    public function compartida(string $token)
    {
        $pj = Character::with(Character::FICHA)->where('enabled', true)->where('token_compartir', $token)->firstOrFail();
        // Las notas son privadas del jugador
        $pj->detalles = collect($pj->detalles ?? [])->except('notas')->all();

        return response()->json(['character' => new CharacterResource($pj)]);
    }

    private function busca(Request $request, $id): Character
    {
        $pj = Character::with(Character::FICHA)->findOrFail($id);
        abort_unless($pj->esDe($request->user()), 403, 'Este personaje no es tuyo');

        return $pj;
    }

    // Solo de su apartado: lo de Dragon Ball no se mezcla con lo de D&D
    private function usable(Request $request, $id, string $modelo): ElementoUsable
    {
        return new ElementoUsable($request->user(), $modelo, dragonBall: (bool) Character::find($id)?->esDragonBall());
    }

    private function cambia(Request $request, $id, callable $cambio)
    {
        DB::transaction(function () use ($request, $id, $cambio) {
            // Bloqueado: dos clics seguidos no se pisan
            Character::whereKey($id)->lockForUpdate()->first();
            $cambio($this->busca($request, $id));
        });

        return response()->json(['character' => new CharacterResource(Character::with(Character::FICHA)->findOrFail($id))]);
    }

    private function falla(string $campo, string $mensaje): never
    {
        throw ValidationException::withMessages([$campo => $mensaje]);
    }
}
