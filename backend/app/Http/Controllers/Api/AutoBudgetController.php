<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AutoBudgetService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AutoBudgetController extends Controller
{
    public function __construct(private readonly AutoBudgetService $autoBudgetService) {}

    public function show(Request $request): JsonResponse
    {
        $horizon = (int) $request->query('horizon_days', 30);
        $horizon = max(7, min(90, $horizon));
        $todayParam = $request->query('today');

        $result = $this->autoBudgetService->calculate($request->user(), $horizon, null, is_string($todayParam) ? $todayParam : null);

        return response()->json($result);
    }

    public function simulate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:1'],
            'date' => ['nullable', 'date'],
            'name' => ['nullable', 'string', 'max:120'],
            'horizon_days' => ['nullable', 'integer', 'min:7', 'max:90'],
        ]);

        $horizon = (int) ($validated['horizon_days'] ?? 30);
        $baseline = $this->autoBudgetService->calculate($request->user(), $horizon);
        $simulated = $this->autoBudgetService->calculate($request->user(), $horizon, [
            'amount' => (float) $validated['amount'],
            'date' => $validated['date'] ?? now()->toDateString(),
            'name' => $validated['name'] ?? 'Rencana Belanja',
        ]);

        $canAffordOnTime = $simulated['summary']['min_projected_balance'] >= 0;
        $keepsBuffer = $simulated['summary']['min_projected_balance'] >= $simulated['summary']['safety_buffer'];

        return response()->json([
            'can_afford_on_time' => $canAffordOnTime,
            'keeps_safety_buffer' => $keepsBuffer,
            'baseline_daily_limit' => $baseline['summary']['safe_to_spend_daily'],
            'simulated_daily_limit' => $simulated['summary']['safe_to_spend_daily'],
            'projected_min_balance' => $simulated['summary']['min_projected_balance'],
            'deficit_amount' => $simulated['summary']['deficit_amount'],
            'simulated' => $simulated,
        ]);
    }
}
