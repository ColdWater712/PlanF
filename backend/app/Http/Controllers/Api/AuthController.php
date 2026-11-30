<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\Category;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'currency' => 'IDR',
            'monthly_savings_target_pct' => 20,
            'safety_buffer_amount' => 500000,
        ]);

        // Seed starter accounts and categories for a smooth onboarding experience
        Account::create([
            'user_id' => $user->id,
            'name' => 'Rekening Utama',
            'type' => 'bank',
            'balance' => 0,
            'color' => '#0f5fa6',
            'is_liquid' => true,
        ]);

        Account::create([
            'user_id' => $user->id,
            'name' => 'Dompet Tunai',
            'type' => 'cash',
            'balance' => 0,
            'color' => '#1b8a3b',
            'is_liquid' => true,
        ]);

        $starterCategories = [
            ['name' => 'Gaji', 'type' => 'income', 'icon' => 'briefcase', 'color' => '#1b8a3b', 'monthly_budget_limit' => null],
            ['name' => 'Freelance & Bonus', 'type' => 'income', 'icon' => 'laptop', 'color' => '#0f5fa6', 'monthly_budget_limit' => null],
            ['name' => 'Makan & Minum', 'type' => 'expense', 'icon' => 'utensils', 'color' => '#d97706', 'monthly_budget_limit' => 2000000],
            ['name' => 'Transportasi', 'type' => 'expense', 'icon' => 'car', 'color' => '#0284c7', 'monthly_budget_limit' => 800000],
            ['name' => 'Tagihan & Cicilan', 'type' => 'expense', 'icon' => 'receipt', 'color' => '#c8282f', 'monthly_budget_limit' => 4000000],
            ['name' => 'Kebutuhan Rumah', 'type' => 'expense', 'icon' => 'shopping-bag', 'color' => '#059669', 'monthly_budget_limit' => 1200000],
            ['name' => 'Hiburan', 'type' => 'expense', 'icon' => 'coffee', 'color' => '#b45309', 'monthly_budget_limit' => 600000],
        ];

        foreach ($starterCategories as $cat) {
            Category::create(array_merge(['user_id' => $user->id], $cat));
        }

        $token = $user->createToken('planf-web')->plainTextToken;

        return response()->json([
            'user' => $user,
            'token' => $token,
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'remember' => ['sometimes', 'boolean'],
        ]);

        $user = User::where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Email atau kata sandi tidak cocok.'],
            ]);
        }

        $remember = (bool) ($validated['remember'] ?? true);
        $expiresAt = $remember ? now()->addDays(90) : now()->addHours(12);
        $token = $user->createToken('planf-web', ['*'], $expiresAt)->plainTextToken;

        return response()->json([
            'user' => $user,
            'token' => $token,
            'remember' => $remember,
            'expires_at' => $expiresAt->toIso8601String(),
        ]);
    }

    public function demoLogin(): JsonResponse
    {
        $user = User::where('email', 'demo@planf.id')->first();

        if (! $user) {
            return response()->json([
                'message' => 'Akun demo belum tersedia. Jalankan php artisan db:seed terlebih dahulu.',
            ], 404);
        }

        $token = $user->createToken('planf-demo')->plainTextToken;

        return response()->json([
            'user' => $user,
            'token' => $token,
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $request->user(),
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'currency' => ['sometimes', 'string', 'max:10'],
            'monthly_savings_target_pct' => ['sometimes', 'numeric', 'min:0', 'max:80'],
            'safety_buffer_amount' => ['sometimes', 'numeric', 'min:0'],
        ]);

        $user = $request->user();
        $user->update($validated);

        return response()->json([
            'user' => $user->fresh(),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Berhasil keluar.']);
    }
}
