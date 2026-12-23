<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * ! Los usuarios de ejemplo tenían un github_id inventado que puede ser el de una persona real:
     * ! al entrar con GitHub habría usado esa cuenta, y una de ellas es de administrador.
     */
    public function up(): void
    {
        DB::table('users')
            ->whereIn('github_id', [1001234, 1005678, 1009999])
            ->where('email', 'like', '%@example.com')
            ->update(['github_id' => null]);
    }

    public function down(): void
    {
    }
};
