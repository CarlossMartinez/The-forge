<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Race;
use App\Models\Subrace;
use App\Models\Background;
use App\Models\Clase;
use App\Models\Subclass;
use App\Models\Manual;

/**
 * ? Opciones para crear personajes. Solo salen las de manuales que el usuario puede usar
 * ? (ver Manual::scopeUsablesPor) y cada una dice de qué manual es.
 */
class FormOptionsController extends Controller
{
    public function index()
    {
        return response()->json([
            'races'       => $this->opciones(Race::class, ['id', 'name']),
            'subraces'    => $this->opciones(Subrace::class, ['id', 'name', 'race_id']),
            'backgrounds' => $this->opciones(Background::class, ['id', 'name']),
            'classes'     => $this->opciones(Clase::class, ['id', 'name', 'hit_die']),
            'subclasses'  => $this->opciones(Subclass::class, ['id', 'name', 'clase_id']),
            'manuals'     => $this->opciones(Manual::class, ['name', 'description']),
        ]);
    }

    public function races()
    {
        return response()->json($this->opciones(Race::class, ['id', 'name']));
    }

    public function subraces()
    {
        return response()->json($this->opciones(Subrace::class, ['id', 'name', 'race_id']));
    }

    public function backgrounds()
    {
        return response()->json($this->opciones(Background::class, ['id', 'name']));
    }

    public function classes()
    {
        return response()->json($this->opciones(Clase::class, ['id', 'name']));
    }

    public function subclasses()
    {
        return response()->json($this->opciones(Subclass::class, ['id', 'name', 'clase_id']));
    }

    public function manuals()
    {
        return response()->json($this->opciones(Manual::class, ['name', 'description']));
    }

    private function opciones(string $modelo, array $campos)
    {
        return $modelo::whereIn('manual_code', Manual::usablesPor(request()->user())->select('manual_code'))
            ->get()
            ->map->only([...$campos, 'manual_code']);
    }
}
