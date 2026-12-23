<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Clase;
use App\Models\Manual;
use App\Models\Subclass;
use App\Http\Requests\StoreClaseRequest;
use App\Http\Requests\UpdateClaseRequest;

class ClaseController extends Controller
{
    public function index()
    {
        $clases = Clase::all();
        return response()->json($clases, 200);
    }

    public function show($id)
    {
        $clase = Clase::find($id);
        if (!$clase) {       
            return response()->json(['message' => 'Clase no encontrada'], 404);
        }
        return response()->json($clase, 200);
    }

    public function store(StoreClaseRequest $request)
    {
        $validatedData = $request->validated();

        $clase = Clase::create($validatedData);
        $clase->guardaProgresion($validatedData['progresion'] ?? null);
        $clase->guardaRasgos($validatedData['rasgos'] ?? null);

        return response()->json(['message' => 'Clase creada exitosamente', 'Clase' => $clase], 201);
    }

    public function update(UpdateClaseRequest $request, $id)
    {
        $clase = Clase::find($id);
        if (!$clase) {
            return response()->json(['message' => 'Clase no encontrada'], 404);
        }
        $validatedData = $request->validated();

        $clase->update($validatedData);
        $clase->guardaProgresion($validatedData['progresion'] ?? null);
        $clase->guardaRasgos($validatedData['rasgos'] ?? null);
        return response()->json(['message' => 'Clase actualizada exitosamente', 'Clase' => $clase], 200);
    }

    public function destroy($id)
    {
        $clase = Clase::find($id);
        if (!$clase) {
            return response()->json(['message' => 'Clase no encontrada'], 404);
        }
        $clase->delete();
        return response()->json(['message' => 'Clase eliminada exitosamente'], 200);
    }

    /**
     * ? Clases de las que el usuario puede colgar una subclase, de cualquier manual que pueda usar.
     * ? Con ?manual_code=X añade las que ya usan las subclases de ese manual aunque ya no sean usables
     * ? (usable = false), para que el editor pueda enseñar su nombre.
     */
    public function usables(Request $request)
    {
        $manualesUsables = Manual::usablesPor($request->user())->pluck('name', 'manual_code');
        $enUso = Subclass::where('manual_code', $request->query('manual_code'))->pluck('clase_id');

        $clases = Clase::with('manual')
            ->whereIn('manual_code', $manualesUsables->keys())
            ->orWhereIn('id', $enUso)
            ->orderBy('name')
            ->get()
            ->map(fn (Clase $clase) => [
                'id'          => $clase->id,
                'name'        => $clase->name,
                'manual_code' => $clase->manual_code,
                'manual_name' => $clase->manual->name,
                'usable'      => $manualesUsables->has($clase->manual_code),
            ]);

        return response()->json($clases, 200);
    }

    public function getClaseByManual($manual_code)
    {
        $clases = Clase::where('manual_code', $manual_code)->get();
        return response()->json($clases, 200);
    }
}