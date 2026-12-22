<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LevelUpRequest;
use App\Http\Resources\CharacterResource;
use App\Models\Character;
use App\Services\SubidaDeNivel;
use Illuminate\Support\Facades\DB;

class LevelUpController extends Controller
{
    // Qué gana y qué tiene que elegir. Con ?clase_id y ?subclass_id, para esa clase y subclase
    public function show(LevelUpRequest $request, $id)
    {
        $subida = new SubidaDeNivel(Character::findOrFail($id), $request->user());

        return response()->json($subida->opciones(
            $request->integer('clase_id') ?: null,
            $request->integer('subclass_id') ?: null
        ));
    }

    public function store(LevelUpRequest $request, $id)
    {
        $datos = $request->validated();

        DB::transaction(function () use ($id, $datos, $request) {
            // Bloqueado y con el nivel esperado: un doble clic no sube dos niveles
            $subida = new SubidaDeNivel(Character::lockForUpdate()->findOrFail($id), $request->user());
            abort_if($subida->nivelNuevo() !== (int) $datos['nivel'], 409, 'El personaje ha cambiado de nivel. Vuelve a abrir la subida de nivel.');

            $subida->aplicar($datos);
        });

        $personaje = Character::with([
            'race', 'subrace', 'background', 'clases.subclass', 'manuals', 'stats',
            'items', 'spells', 'feats', 'passives', 'proeficiencies', 'spellSlots',
        ])->findOrFail($id);

        return response()->json([
            'message'   => 'Personaje subido de nivel correctamente',
            'character' => new CharacterResource($personaje),
        ]);
    }
}
