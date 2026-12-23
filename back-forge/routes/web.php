<?php

use App\Http\Controllers\Api\AuthController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// ? GITHUB_REDIRECT_URI puede apuntar aquí o a /api/auth/github/callback: las dos hacen lo mismo
Route::get('/auth/github/callback', [AuthController::class, 'handleGithubCallback'])->middleware('throttle:30,1');
