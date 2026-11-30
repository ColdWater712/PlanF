<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('income_schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('account_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 150);
            $table->decimal('amount', 15, 2);
            $table->date('expected_date');
            $table->enum('frequency', ['once', 'monthly', 'biweekly', 'weekly'])->default('monthly');
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'expected_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('income_schedules');
    }
};
