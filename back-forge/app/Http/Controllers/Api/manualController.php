<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Models\Manual;
use App\Http\Requests\StoreManualRequest;
use App\Http\Requests\UpdateManualRequest;


class manualController extends Controller
{
   public function index()
    {
        $manuals = Manual::all();

        if ($manuals->isEmpty()) {
            return response()->json(['message' => 'No se encontraron manuales'], 200);
        }

        return response()->json($manuals, 200);
    }

    public function show($manual_code)
    {
        $manual = Manual::where('manual_code', $manual_code)->first();

        if (!$manual) {
            return response()->json(['message' => 'Manual no encontrado'], 404);
        }

        return response()->json($manual, 200);
    }

    public function disable(Manual $manual)
    {
        $manual->update(['is_active' => false]);
        return response()->json(['message' => 'Manual desactivado correctamente'], 200);
    }

    public function getActiveManualsByUser($userId)
    {
        $manuals = Manual::where('user_id', $userId)->where('is_active', true)->get();

        if ($manuals->isEmpty()) {
            return response()->json(['message' => 'No se encontraron manuales para este usuario'], 200);
        }

        return response()->json($manuals, 200);
    }

    public function store(StoreManualRequest $request)
    {
        $validatedData = $request->validated();

        // ? El dueño es siempre quien está logueado (un admin sí puede indicar otro user_id)
        if ((int) $request->user()->role_id !== 1 || !isset($validatedData['user_id'])) {
            $validatedData['user_id'] = $request->user()->id;
        }

        $manual = Manual::create($validatedData);

        return response()->json(['message' => 'Manual creado exitosamente', 'manual' => $manual], 201);
    }

    public function enable(Manual $manual)
    {
        $manual->update(['is_active' => true]);
        return response()->json(['message' => 'Manual activado correctamente'], 200);
    }

    public function update(UpdateManualRequest $request, Manual $manual)
    {
        $validatedData = $request->validated();

        // ! Solo un admin puede cambiar el dueño de un manual
        if ((int) $request->user()->role_id !== 1) {
            unset($validatedData['user_id']);
        }

        $manual->update($validatedData);

        return response()->json(['message' => 'Manual actualizado exitosamente', 'manual' => $manual], 200);
    }

    /**
     * ? Elimina el manual y TODO su contenido (clases, razas, conjuros...).
     * ? Como todas las FK son "restrict" hay que borrar en orden: primero las tablas pivote,
     * ? luego subclases/subrazas, luego el resto y por último el manual. Todo en una transacción:
     * ? si algo falla (por ejemplo, un personaje usa una raza del manual) no se borra nada.
     */
    public function destroy(Manual $manual)
    {
        $code = $manual->manual_code;

        // Si algún personaje usa este manual (aunque no sea el principal) no lo dejo borrar: perdería parte de su ficha
        if (DB::table('characters')->where('manual_code', $code)->exists()
            || DB::table('character_manual')->where('manual_code', $code)->exists()) {
            return response()->json([
                'message' => 'No se puede eliminar: hay personajes que usan este manual. Desactívalo en su lugar.',
            ], 409);
        }

        DB::transaction(function () use ($code) {
            $ids = fn (string $tabla) => DB::table($tabla)->where('manual_code', $code)->pluck('id');

            $clases = $ids('clases');
            $subclases = $ids('subclasses');
            $razas = $ids('races');
            $subrazas = $ids('subraces');
            $conjuros = $ids('spells');
            $pasivas = $ids('passives');
            $trasfondos = $ids('backgrounds');
            $competencias = $ids('proeficiencies');

            // 1. Tablas pivote que apuntan a elementos de este manual
            DB::table('clase_passive')->whereIn('clase_id', $clases)->orWhereIn('passive_id', $pasivas)->delete();
            DB::table('clase_spell')->whereIn('clase_id', $clases)->orWhereIn('spell_id', $conjuros)->delete();
            DB::table('clase_proeficiencie')->whereIn('clase_id', $clases)->orWhereIn('proeficiencie_id', $competencias)->delete();
            DB::table('subclass_passive')->whereIn('subclass_id', $subclases)->orWhereIn('passive_id', $pasivas)->delete();
            DB::table('subclass_spell')->whereIn('subclass_id', $subclases)->orWhereIn('spell_id', $conjuros)->delete();
            DB::table('race_passive')->whereIn('race_id', $razas)->orWhereIn('passive_id', $pasivas)->delete();
            DB::table('subrace_passive')->whereIn('subrace_id', $subrazas)->orWhereIn('passive_id', $pasivas)->delete();
            DB::table('background_proeficiencie')->whereIn('background_id', $trasfondos)->orWhereIn('proeficiencie_id', $competencias)->delete();

            // 2. Hijos que dependen de otras tablas del manual
            DB::table('subclasses')->where('manual_code', $code)->delete();
            DB::table('subraces')->where('manual_code', $code)->delete();

            // 3. El resto de secciones
            foreach (['clases', 'races', 'spells', 'passives', 'feats', 'items', 'backgrounds', 'stats', 'proeficiencies'] as $tabla) {
                DB::table($tabla)->where('manual_code', $code)->delete();
            }

            // 4. El manual
            DB::table('manuals')->where('manual_code', $code)->delete();
        });

        return response()->json(['message' => 'Manual eliminado correctamente'], 200);
    }

    public function fullManual($manual_code){
        $manual =  Manual::with(['spells', 'races', 'feats', 'backgrounds', 'classes', 'subclasses', 'subraces', 'items', 'passives', 'stats'])
            ->where('manual_code', $manual_code)
            ->first();

        if (!$manual) {
            return response()->json(['message' => 'Manual no encontrado'], 404);
        }

        foreach (['spells', 'races', 'feats', 'backgrounds', 'classes', 'subclasses', 'subraces', 'items', 'passives', 'stats'] as $r) {
            $manual->$r->each(function ($item) {
                $item->makeHidden(['manual_code']);
            });
        }

        // Para el editor: qué rasgos da cada elemento y en qué listas está cada conjuro
        foreach (['races', 'subraces', 'classes', 'subclasses'] as $seccion) {
            $manual->$seccion->load('passives:id,name')->each(function ($elemento) {
                $elemento->setAttribute('rasgos', $elemento->passives->map(fn ($p) => [
                    'id' => $p->id, 'name' => $p->name, 'nivel' => (int) ($p->pivot->level_required ?? 1),
                ]))->unsetRelation('passives');
            });
        }
        $manual->spells->load('classes:id')->each(
            fn ($s) => $s->setAttribute('clases', $s->classes->modelKeys())->unsetRelation('classes')
        );

        return response()->json($manual);
    }
}

