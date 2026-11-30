<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\IncomeSchedule;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class IncomeScheduleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $schedules = $request->user()->incomeSchedules()
            ->with('account:id,name,type')
            ->orderBy('expected_date', 'asc')
            ->get();

        return response()->json(['data' => $schedules]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'amount' => ['required', 'numeric', 'min:1'],
            'expected_date' => ['required', 'date'],
            'frequency' => ['required', 'in:once,monthly,biweekly,weekly'],
            'account_id' => ['nullable', 'integer'],
            'is_active' => ['boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        if (! empty($validated['account_id'])) {
            $request->user()->accounts()->findOrFail($validated['account_id']);
        }

        $schedule = IncomeSchedule::create([
            'user_id' => $request->user()->id,
            'account_id' => $validated['account_id'] ?? null,
            'name' => $validated['name'],
            'amount' => $validated['amount'],
            'expected_date' => $validated['expected_date'],
            'frequency' => $validated['frequency'],
            'is_active' => (bool) ($validated['is_active'] ?? true),
            'notes' => $validated['notes'] ?? null,
        ]);

        return response()->json(['data' => $schedule->load('account:id,name,type')], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $schedule = $request->user()->incomeSchedules()->findOrFail($id);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:150'],
            'amount' => ['sometimes', 'numeric', 'min:1'],
            'expected_date' => ['sometimes', 'date'],
            'frequency' => ['sometimes', 'in:once,monthly,biweekly,weekly'],
            'account_id' => ['nullable', 'integer'],
            'is_active' => ['sometimes', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $schedule->update($validated);

        return response()->json(['data' => $schedule->fresh()->load('account:id,name,type')]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $schedule = $request->user()->incomeSchedules()->findOrFail($id);
        $schedule->delete();

        return response()->json(['message' => 'Jadwal pemasukan dihapus.']);
    }
}
