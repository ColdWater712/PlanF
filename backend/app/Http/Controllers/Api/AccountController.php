<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AccountController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $accounts = $request->user()->accounts()->orderBy('id', 'asc')->get();

        return response()->json([
            'data' => $accounts,
            'summary' => [
                'total_net_worth' => round((float) $accounts->where('is_active', true)->sum('balance'), 2),
                'liquid_balance' => round((float) $accounts->where('is_active', true)->where('is_liquid', true)->sum('balance'), 2),
                'investment_balance' => round((float) $accounts->where('is_active', true)->where('is_liquid', false)->sum('balance'), 2),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'type' => ['required', 'in:cash,bank,ewallet,investment'],
            'balance' => ['required', 'numeric'],
            'color' => ['nullable', 'string', 'max:20'],
            'is_liquid' => ['boolean'],
        ]);

        $isLiquid = array_key_exists('is_liquid', $validated)
            ? (bool) $validated['is_liquid']
            : ($validated['type'] !== 'investment');

        $account = Account::create([
            'user_id' => $request->user()->id,
            'name' => $validated['name'],
            'type' => $validated['type'],
            'balance' => $validated['balance'],
            'color' => $validated['color'] ?? '#1b8a3b',
            'is_liquid' => $isLiquid,
            'is_active' => true,
        ]);

        return response()->json(['data' => $account], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $account = $request->user()->accounts()->findOrFail($id);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:100'],
            'type' => ['sometimes', 'in:cash,bank,ewallet,investment'],
            'balance' => ['sometimes', 'numeric'],
            'color' => ['sometimes', 'string', 'max:20'],
            'is_liquid' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $account->update($validated);

        return response()->json(['data' => $account->fresh()]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $account = $request->user()->accounts()->findOrFail($id);
        $account->delete();

        return response()->json(['message' => 'Akun dihapus.']);
    }
}
