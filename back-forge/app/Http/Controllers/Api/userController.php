<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

use App\Models\User;
use App\Models\Character;
use App\Http\Resources\UserResource;
use App\Http\Resources\CharacterResource;
use App\Http\Requests\UpdateUserRequest;
use App\Http\Requests\StoreUserRequest;

class userController extends Controller
{
    // La lista entera, con los correos, es solo para los admins
    public function index(Request $request)
    {
        $this->soloAdmin($request);

        $users = User::all();

        if($users->isEmpty()) {
            return response()->json(['message' => 'No se encontraron usuarios'], 200);
        }

        return response()->json($users, 200);
    }

    public function show(Request $request, $id)
    {
        $this->soloDuenioOAdmin($request, $id);

        $user = User::find($id);
        if(!$user){
            return response()->json(['message' => 'Usuario no encontrado'], 404);
        }

        return response()->json($user, 200);
    }

    public function store(StoreUserRequest $request)
    {
        $data = $request->validated();

        try {
            $user = User::create($data);
        } catch (Exception $e) {
            return response()->json(['message' => 'Error al crear el usuario', 'error' => $e->getMessage()], 500);
        }   
        return response()->json(['message' => 'Usuario creado exitosamente', 'user' => $user], 201); // El codigo 201 es para decir que se ha creado bien
    }

    public function update(UpdateUserRequest $request)
    {
        // Los permisos y los campos permitidos se comprueban en UpdateUserRequest
        $user = $request->usuario();

        try {
            $data = $request->validated();
            $user->update($data);
            return response()->json([
                'msg'  => 'User actualitzat correctament',
                'user' => new UserResource($user)
            ]);
        } catch (Exception $e) {
            return response()->json([
                'message' => 'Error al actualizar el usuario',
                'error'   => $e->getMessage()
            ], 500);
        }
    }

    public function destroy(Request $request, $userUpdateDestroy)
    {
        $user = User::deRuta($userUpdateDestroy);
        $this->soloDuenioOAdmin($request, $user?->id);
        abort_unless($user, 404, 'Usuario no encontrado');

        try {
            $user->delete();
            return (new UserResource($user))->additional(['msg' => 'Usuari eliminat correctament']);
        } catch (Exception $e) {
            return response()->json([
                'msg' => 'Aquest usuari no pot ser eliminat perquè està referenciat en altres taules',
                'error' => $e->getMessage()
            ]);
        }
    }

    public function getCharactersByUserId($id)
    {
        try {
            $characters = Character::with([
                'race',
                'subrace',
                'background',
                'clases.subclass',
                'subclass',
                'manual',

                'stats',

                'items',
                'spells',

                'feats',
                'passives',
                'proeficiencies',

                'spellSlots'
            ])->where('user_id', $id)->where('enabled', true)->get();

            return response()->json(['characters' => CharacterResource::collection($characters)->toArray(request())], 200);
        } catch (Exception $e) {
            return response()->json(['message' => 'Error al obtener personajes del usuario', 'error' => $e->getMessage()], 500);
        }
    }

    private function soloAdmin(Request $request): void
    {
        abort_unless($request->user()->esAdmin(), 403, 'Solo un administrador puede hacer esto');
    }

    // Un id que no existe da también 403: así no se puede averiguar qué usuarios hay
    private function soloDuenioOAdmin(Request $request, $id): void
    {
        abort_unless($request->user()->esAdmin() || (int) $request->user()->id === (int) $id, 403, 'No puedes ver ni cambiar a otro usuario');
    }
}
