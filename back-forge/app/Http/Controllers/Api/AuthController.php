<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Contracts\User as SocialUser;
use RuntimeException;

class AuthController extends Controller
{
    /**
     * Proveedores OAuth permitidos y la columna de users donde guardo su id
     */
    private const PROVEEDORES = [
        'github' => 'github_id',
        'google' => 'google_id',
    ];

    /**
     * ? Varias apps usan este back (the-forge en :3000 y El-Compedio en :4200).
     * ? El front manda ?app=compedio y lo guardo en el "state" de OAuth para saber a dónde volver.
     */
    private function urlFront(?string $app): string
    {
        return config($app === 'compedio' ? 'services.fronts.compedio' : 'services.fronts.forge');
    }

    public function redirectToGithub(Request $request)
    {
        return $this->redirectTo('github', $request);
    }

    public function redirectToGoogle(Request $request)
    {
        return $this->redirectTo('google', $request);
    }

    public function handleGithubCallback(Request $request)
    {
        return $this->handleCallback('github', $request);
    }

    public function handleGoogleCallback(Request $request)
    {
        return $this->handleCallback('google', $request);
    }

    /**
     * Devuelve la URL del proveedor para que el front redirija al usuario
     */
    private function redirectTo(string $proveedor, Request $request)
    {
        $parametros = ['state' => $request->query('app', 'forge')];
        if ($proveedor === 'github') {
            $parametros['allow_signup'] = 'true';
        }

        $driver = Socialite::driver($proveedor)->stateless()->with($parametros);

        return response()->json([
            'url' => $driver->redirect()->getTargetUrl(),
        ]);
    }

    private function handleCallback(string $proveedor, Request $request)
    {
        $front = $this->urlFront($request->query('state'));

        try {
            $socialUser = Socialite::driver($proveedor)->stateless()->user();

            $user = $this->buscarOCrearUsuario($proveedor, $socialUser);

            $token = $user->createToken('auth_token')->plainTextToken;

            return redirect($front . '/auth/callback?token=' . $token);
        } catch (\Exception $e) {
            report($e);
            return redirect($front . '/login?error=true');
        }
    }

    /**
     * ? Busco primero por el id del proveedor y si no por email,
     * ? así la misma persona puede entrar con GitHub o con Google y es el mismo usuario.
     */
    private function buscarOCrearUsuario(string $proveedor, SocialUser $socialUser): User
    {
        $columna = self::PROVEEDORES[$proveedor];

        $user = User::where($columna, $socialUser->getId())->first();

        // ! Con un correo sin verificar se podría entrar en la cuenta de otro. GitHub solo devuelve verificados
        if (!$user && $proveedor === 'google' && !($socialUser->user['email_verified'] ?? false)) {
            throw new RuntimeException('El correo de Google no está verificado');
        }

        if (!$user && $socialUser->getEmail()) {
            $user = User::where('email', $socialUser->getEmail())->first();
        }

        $datos = [
            $columna   => $socialUser->getId(),
            'username' => $socialUser->getNickname() ?? $socialUser->getName() ?? 'user_' . $socialUser->getId(),
            'image'    => $socialUser->getAvatar(),
        ];

        if ($user) {
            // ! No toco el role_id: antes se ponía 1 (admin) en cada login
            $user->update($datos);
            return $user;
        }

        return User::create($datos + [
            'email'   => $socialUser->getEmail(),
            'role_id' => 3, // user
        ]);
    }

    public function logout(Request $request)
    {
        // Elimina solo el token actual
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Sessió tancada correctament'
        ]);
    }

    public function me(Request $request)
    {
        return response()->json($request->user());
    }
}
