<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SavingsGoal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SavingsGoalController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $goals = $request->user()->savingsGoals()
            ->orderBy('deadline', 'asc')
            ->get();

        return response()->json(['data' => $goals]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'target_amount' => ['required', 'numeric', 'min:1'],
            'current_amount' => ['nullable', 'numeric', 'min:0'],
            'deadline' => ['nullable', 'date'],
            'priority' => ['nullable', 'in:high,medium,low'],
            'color' => ['nullable', 'string', 'max:20'],
        ]);

        $goal = SavingsGoal::create([
            'user_id' => $request->user()->id,
            'name' => $validated['name'],
            'target_amount' => $validated['target_amount'],
            'current_amount' => $validated['current_amount'] ?? 0,
            'deadline' => $validated['deadline'] ?? null,
            'priority' => $validated['priority'] ?? 'medium',
            'color' => $validated['color'] ?? '#1b8a3b',
        ]);

        return response()->json(['data' => $goal], 201);
    }

    public function contribute(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $goal = $user->savingsGoals()->findOrFail($id);

        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:1'],
            'account_id' => ['nullable', 'integer'],
        ]);

        DB::transaction(function () use ($user, $goal, $validated) {
            if (! empty($validated['account_id'])) {
                $account = $user->accounts()->findOrFail($validated['account_id']);
                $account->decrement('balance', (float) $validated['amount']);
            }
            $goal->increment('current_amount', (float) $validated['amount']);
        });

        return response()->json(['data' => $goal->fresh()]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $goal = $request->user()->savingsGoals()->findOrFail($id);
        $goal->delete();

        return response()->json(['message' => 'Target tabungan dihapus.']);
    }
}
