<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('currency', 10)->default('IDR')->after('password');
            $table->decimal('monthly_savings_target_pct', 5, 2)->default(20.00)->after('currency');
            $table->decimal('safety_buffer_amount', 15, 2)->default(500000.00)->after('monthly_savings_target_pct');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['currency', 'monthly_savings_target_pct', 'safety_buffer_amount']);
        });
    }
};
