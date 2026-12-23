<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Background;
use App\Http\Requests\StoreBackgroundRequest;
use App\Http\Requests\UpdateBackgroundRequest;

class backgroundController extends Controller
{
    public function index()
    {
        $backgrounds = Background::all();
        return response()->json($backgrounds, 200);
    }

    public function show($id)
    {
        $background = Background::find($id);
        if (!$background) {       
            return response()->json(['message' => 'Background no encontrado'], 404);
        }
        return response()->json($background, 200);
    }

    public function store(StoreBackgroundRequest $request)
    {
        $validatedData = $request->validated();

        $background = Background::create($validatedData);

        return response()->json(['message' => 'Background creado exitosamente', 'background' => $background], 201);
    }

    public function update(UpdateBackgroundRequest $request, $id)
    {
        $background = Background::find($id);
        if (!$background) {
            return response()->json(['message' => 'Background no encontrado'], 404);
        }
        $validatedData = $request->validated();

        // El editor solo toca el dinero: el equipo que tuviera se queda
        if (isset($validatedData['datos'])) {
            $validatedData['datos'] += $background->datos ?? [];
        }
        $background->update($validatedData);
        return response()->json(['message' => 'Background actualizado exitosamente', 'background' => $background], 200);
    }

    public function destroy($id)
    {
        $background = Background::find($id);
        if (!$background) {
            return response()->json(['message' => 'Background no encontrado'], 404);
        }
        $background->delete();
        return response()->json(['message' => 'Background eliminado exitosamente'], 200);
    }

    public function getBackgroundByManual($manual_code)
    {
        $backgrounds = Background::where('manual_code', $manual_code)->get();
        return response()->json($backgrounds, 200);
    }
}