<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('liabilities', function (Blueprint $table) {
            $table->unsignedSmallInteger('recurrence_total')->nullable()->after('recurrence_interval');
            $table->unsignedSmallInteger('recurrence_current')->default(1)->after('recurrence_total');
        });
    }

    public function down(): void
    {
        Schema::table('liabilities', function (Blueprint $table) {
            $table->dropColumn(['recurrence_total', 'recurrence_current']);
        });
    }
};
