<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AutoBudgetService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(private readonly AutoBudgetService $autoBudgetService) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $todayParam = $request->query('today');
        $today = is_string($todayParam) && $todayParam !== ''
            ? Carbon::parse($todayParam)->startOfDay()
            : Carbon::today();
        $now = $today->copy();
        $startOfMonth = $now->copy()->startOfMonth()->toDateString();
        $endOfMonth = $now->copy()->endOfMonth()->toDateString();

        $monthlyIncome = (float) $user->transactions()
            ->where('type', 'income')
            ->whereBetween('transaction_date', [$startOfMonth, $endOfMonth])
            ->sum('amount');

        $monthlyExpense = (float) $user->transactions()
            ->where('type', 'expense')
            ->whereBetween('transaction_date', [$startOfMonth, $endOfMonth])
            ->sum('amount');

        // 6-month trend
        $trend = [];
        for ($i = 5; $i >= 0; $i--) {
            $month = $now->copy()->subMonths($i);
            $mStart = $month->copy()->startOfMonth()->toDateString();
            $mEnd = $month->copy()->endOfMonth()->toDateString();

            $inc = (float) $user->transactions()
                ->where('type', 'income')
                ->whereBetween('transaction_date', [$mStart, $mEnd])
                ->sum('amount');

            $exp = (float) $user->transactions()
                ->where('type', 'expense')
                ->whereBetween('transaction_date', [$mStart, $mEnd])
                ->sum('amount');

            $trend[] = [
                'month' => $month->translatedFormat('M Y'),
                'income' => round($inc, 2),
                'expense' => round($exp, 2),
                'net' => round($inc - $exp, 2),
            ];
        }

        // Category spending vs budget limits for current month
        $categoryBreakdown = $user->categories()
            ->where('type', 'expense')
            ->get()
            ->map(function ($cat) use ($user, $startOfMonth, $endOfMonth) {
                $spent = (float) $user->transactions()
                    ->where('category_id', $cat->id)
                    ->where('type', 'expense')
                    ->whereBetween('transaction_date', [$startOfMonth, $endOfMonth])
                    ->sum('amount');

                return [
                    'id' => $cat->id,
                    'name' => $cat->name,
                    'color' => $cat->color,
                    'spent' => round($spent, 2),
                    'limit' => $cat->monthly_budget_limit ? round((float) $cat->monthly_budget_limit, 2) : null,
                    'usage_pct' => $cat->monthly_budget_limit > 0
                        ? round(($spent / $cat->monthly_budget_limit) * 100, 1)
                        : null,
                ];
            })
            ->sortByDesc('spent')
            ->values();

        $allActiveLiabilities = $user->liabilities()
            ->whereIn('status', ['unpaid', 'partial', 'overdue'])
            ->orderBy('due_date', 'asc')
            ->get();

        $limit7 = $today->copy()->addDays(7);
        $limit14 = $today->copy()->addDays(14);
        $limit30 = $today->copy()->addMonthNoOverflow();

        $window7 = $allActiveLiabilities->filter(fn ($l) => Carbon::parse($l->due_date)->startOfDay()->lte($limit7));
        $window14 = $allActiveLiabilities->filter(fn ($l) => Carbon::parse($l->due_date)->startOfDay()->lte($limit14));
        $window30 = $allActiveLiabilities->filter(fn ($l) => Carbon::parse($l->due_date)->startOfDay()->lte($limit30));

        $upcomingLiabilities = $allActiveLiabilities->take(6)->values();

        $recentTransactions = $user->transactions()
            ->with(['account:id,name,type,color', 'category:id,name,color,icon'])
            ->orderBy('transaction_date', 'desc')
            ->orderBy('id', 'desc')
            ->limit(8)
            ->get();

        $accounts = $user->accounts()->where('is_active', true)->get();
        $goals = $user->savingsGoals()->orderBy('deadline', 'asc')->limit(4)->get();
        $autoBudget = $this->autoBudgetService->calculate($user, 30, null, is_string($todayParam) ? $todayParam : null);

        return response()->json([
            'monthly_summary' => [
                'month_label' => $now->translatedFormat('F Y'),
                'income' => round($monthlyIncome, 2),
                'expense' => round($monthlyExpense, 2),
                'net_cashflow' => round($monthlyIncome - $monthlyExpense, 2),
                'savings_rate_pct' => $monthlyIncome > 0
                    ? round((($monthlyIncome - $monthlyExpense) / $monthlyIncome) * 100, 1)
                    : 0.0,
            ],
            'liability_windows' => [
                'days_7' => [
                    'total' => round((float) $window7->sum('remaining_amount'), 2),
                    'count' => $window7->count(),
                ],
                'days_14' => [
                    'total' => round((float) $window14->sum('remaining_amount'), 2),
                    'count' => $window14->count(),
                ],
                'days_30' => [
                    'total' => round((float) $window30->sum('remaining_amount'), 2),
                    'count' => $window30->count(),
                ],
            ],
            'auto_budget' => $autoBudget,
            'trend' => $trend,
            'category_breakdown' => $categoryBreakdown,
            'upcoming_liabilities' => $upcomingLiabilities,
            'recent_transactions' => $recentTransactions,
            'accounts' => $accounts,
            'savings_goals' => $goals,
        ]);
    }
}
