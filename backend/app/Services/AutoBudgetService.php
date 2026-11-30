<?php

namespace App\Services;

use App\Models\User;
use Carbon\Carbon;

class AutoBudgetService
{
    /**
     * Compute date-aware automatic budgeting and safe-to-spend limits
     * based on current liquid balances, scheduled incomes, and liability deadlines.
     */
    public function calculate(User $user, int $horizonDays = 30, ?array $simulatedPurchase = null, ?string $asOfDate = null): array
    {
        $today = $asOfDate ? Carbon::parse($asOfDate)->startOfDay() : Carbon::today();
        $horizonEnd = match ($horizonDays) {
            30 => $today->copy()->addMonthNoOverflow(),
            60 => $today->copy()->addMonthsNoOverflow(2),
            90 => $today->copy()->addMonthsNoOverflow(3),
            default => $today->copy()->addDays($horizonDays),
        };
        $actualHorizonDays = max(1, (int) $today->diffInDays($horizonEnd));

        $liquidBalance = (float) $user->accounts()
            ->where('is_active', true)
            ->where('is_liquid', true)
            ->sum('balance');

        $totalNetWorth = (float) $user->accounts()
            ->where('is_active', true)
            ->sum('balance');

        $safetyBuffer = max(0.0, (float) ($user->safety_buffer_amount ?? 0));
        $savingsTargetPct = max(0.0, min(80.0, (float) ($user->monthly_savings_target_pct ?? 20)));

        // Gather unpaid/partial/overdue liabilities
        $liabilities = $user->liabilities()
            ->whereIn('status', ['unpaid', 'partial', 'overdue'])
            ->orderBy('due_date', 'asc')
            ->get();

        $events = [];
        $overdueTotal = 0.0;
        $upcomingLiabilitiesTotal = 0.0;

        foreach ($liabilities as $liability) {
            $remaining = $liability->remaining_amount;
            if ($remaining <= 0) {
                continue;
            }

            $dueDate = Carbon::parse($liability->due_date)->startOfDay();
            if ($dueDate->gt($horizonEnd)) {
                continue;
            }

            $isOverdue = $dueDate->lt($today);
            if ($isOverdue) {
                $overdueTotal += $remaining;
            }
            $upcomingLiabilitiesTotal += $remaining;

            $effectiveDate = $isOverdue ? $today->copy() : $dueDate->copy();
            if ($effectiveDate->lte($horizonEnd)) {
                $events[] = [
                    'date' => $effectiveDate->toDateString(),
                    'original_date' => $dueDate->toDateString(),
                    'type' => 'liability',
                    'id' => $liability->id,
                    'name' => $liability->name,
                    'category' => $liability->category,
                    'priority' => $liability->priority,
                    'amount' => -$remaining,
                    'is_overdue' => $isOverdue,
                    'days_from_today' => max(0, (int) $today->diffInDays($effectiveDate, false)),
                ];
            }

            // Project future recurring cycles inside the selected horizon
            if ($liability->is_recurring && in_array($liability->recurrence_interval, ['monthly', 'yearly'], true)) {
                $cycle = (int) ($liability->recurrence_current ?? 1);
                $maxCycle = $liability->recurrence_total ? (int) $liability->recurrence_total : null;
                $cursor = $dueDate->copy();
                $guard = 0;

                while ($guard < 12) {
                    $cycle++;
                    if ($maxCycle !== null && $cycle > $maxCycle) {
                        break;
                    }
                    $cursor = $liability->recurrence_interval === 'yearly'
                        ? $cursor->copy()->addYear()
                        : $cursor->copy()->addMonthNoOverflow();

                    if ($cursor->gt($horizonEnd)) {
                        break;
                    }
                    if ($cursor->gte($today)) {
                        $cycleAmount = (float) $liability->total_amount;
                        $upcomingLiabilitiesTotal += $cycleAmount;
                        $events[] = [
                            'date' => $cursor->toDateString(),
                            'original_date' => $cursor->toDateString(),
                            'type' => 'liability',
                            'id' => $liability->id,
                            'name' => $maxCycle ? "{$liability->name} ({$cycle}/{$maxCycle})" : $liability->name,
                            'category' => $liability->category,
                            'priority' => $liability->priority,
                            'amount' => -$cycleAmount,
                            'is_overdue' => false,
                            'days_from_today' => max(0, (int) $today->diffInDays($cursor, false)),
                        ];
                    }
                    $guard++;
                }
            }
        }

        // Optional simulated "what-if" purchase
        if ($simulatedPurchase && ($simulatedPurchase['amount'] ?? 0) > 0) {
            $simDate = isset($simulatedPurchase['date'])
                ? Carbon::parse($simulatedPurchase['date'])->startOfDay()
                : $today->copy();
            if ($simDate->lt($today)) {
                $simDate = $today->copy();
            }
            if ($simDate->lte($horizonEnd)) {
                $events[] = [
                    'date' => $simDate->toDateString(),
                    'original_date' => $simDate->toDateString(),
                    'type' => 'simulation',
                    'id' => null,
                    'name' => $simulatedPurchase['name'] ?? 'Simulasi Belanja',
                    'category' => 'simulation',
                    'priority' => 'medium',
                    'amount' => -(float) $simulatedPurchase['amount'],
                    'is_overdue' => false,
                    'days_from_today' => max(0, (int) $today->diffInDays($simDate, false)),
                ];
            }
        }

        // Gather active income schedules projected into the horizon
        $schedules = $user->incomeSchedules()
            ->where('is_active', true)
            ->orderBy('expected_date', 'asc')
            ->get();

        $expectedIncomeTotal = 0.0;

        foreach ($schedules as $schedule) {
            $occurrences = $this->expandIncomeOccurrences($schedule->expected_date, $schedule->frequency, $today, $horizonEnd);
            foreach ($occurrences as $occDate) {
                $amount = (float) $schedule->amount;
                $expectedIncomeTotal += $amount;
                $events[] = [
                    'date' => $occDate->toDateString(),
                    'original_date' => $occDate->toDateString(),
                    'type' => 'income',
                    'id' => $schedule->id,
                    'name' => $schedule->name,
                    'category' => $schedule->frequency,
                    'priority' => 'low',
                    'amount' => $amount,
                    'is_overdue' => false,
                    'days_from_today' => max(0, (int) $today->diffInDays($occDate, false)),
                ];
            }
        }

        // Sort chronologically; on the same day, income settles before liabilities
        usort($events, function (array $a, array $b) {
            if ($a['date'] !== $b['date']) {
                return strcmp($a['date'], $b['date']);
            }
            $order = ['income' => 0, 'simulation' => 1, 'liability' => 2];

            return ($order[$a['type']] ?? 9) <=> ($order[$b['type']] ?? 9);
        });

        // Simulate chronological running balance & find bottlenecks
        $runningBalance = $liquidBalance;
        $timeline = [
            [
                'date' => $today->toDateString(),
                'type' => 'start',
                'name' => 'Saldo Cair Saat Ini',
                'amount' => $liquidBalance,
                'balance_after' => round($runningBalance, 2),
                'status' => $runningBalance >= $safetyBuffer ? 'safe' : 'tight',
                'days_from_today' => 0,
            ],
        ];

        $minProjectedBalance = $runningBalance;
        $bottleneckEvent = null;
        $tightestDailyLimit = null;
        $tightestBottleneck = null;

        // Track minimum balance at every checkpoint
        foreach ($events as $event) {
            $runningBalance += $event['amount'];
            $balanceAfter = round($runningBalance, 2);

            $eventStatus = 'safe';
            if ($balanceAfter < 0) {
                $eventStatus = 'deficit';
            } elseif ($balanceAfter < $safetyBuffer) {
                $eventStatus = 'tight';
            }

            $timeline[] = [
                'date' => $event['date'],
                'original_date' => $event['original_date'],
                'type' => $event['type'],
                'id' => $event['id'],
                'name' => $event['name'],
                'category' => $event['category'],
                'priority' => $event['priority'],
                'amount' => round($event['amount'], 2),
                'balance_after' => $balanceAfter,
                'status' => $eventStatus,
                'is_overdue' => $event['is_overdue'],
                'days_from_today' => $event['days_from_today'],
            ];

            if ($balanceAfter < $minProjectedBalance) {
                $minProjectedBalance = $balanceAfter;
                $bottleneckEvent = end($timeline);
            }

            // Compute safe daily allowance up to this liability deadline
            if ($event['type'] === 'liability') {
                $daysUntil = max(1, (int) $event['days_from_today']);
                $surplusAboveBuffer = max(0.0, $balanceAfter - $safetyBuffer);
                $dailyAllowedUntilHere = $surplusAboveBuffer / $daysUntil;

                if ($tightestDailyLimit === null || $dailyAllowedUntilHere < $tightestDailyLimit) {
                    $tightestDailyLimit = $dailyAllowedUntilHere;
                    $tightestBottleneck = [
                        'liability_id' => $event['id'],
                        'name' => $event['name'],
                        'due_date' => $event['original_date'],
                        'days_until_due' => $event['days_from_today'],
                        'amount' => abs($event['amount']),
                        'projected_balance_after' => $balanceAfter,
                        'max_spend_until_due' => round($surplusAboveBuffer, 2),
                        'daily_limit_until_due' => round($dailyAllowedUntilHere, 2),
                    ];
                }
            }
        }

        // End-of-horizon disposable pool (respecting savings target and safety buffer)
        $savingsReserve = round($expectedIncomeTotal * ($savingsTargetPct / 100), 2);
        $endBalance = round($runningBalance, 2);
        $horizonDisposable = max(0.0, $endBalance - $safetyBuffer - $savingsReserve);
        $horizonDaily = $horizonDisposable / $actualHorizonDays;

        // Final safe daily spend is the MINIMUM of the tightest deadline bottleneck and the full-horizon daily allowance
        // so you never run short before a bill AND never overspend your monthly savings target!
        if ($minProjectedBalance < 0) {
            $safeDailySpend = 0.0;
            $safeTotalSpend = 0.0;
        } else {
            $minAboveBuffer = max(0.0, $minProjectedBalance - $safetyBuffer);
            $safeTotalSpend = round(min($minAboveBuffer, $horizonDisposable), 2);
            $safeDailySpend = $tightestDailyLimit !== null
                ? round(min($tightestDailyLimit, $horizonDaily), 2)
                : round($horizonDaily, 2);
        }

        $safeWeeklySpend = round(min($safeTotalSpend, $safeDailySpend * 7), 2);

        $status = 'healthy';
        if ($minProjectedBalance < 0) {
            $status = 'deficit';
        } elseif ($minProjectedBalance < $safetyBuffer || $safeDailySpend < 50000) {
            $status = 'tight';
        }

        // Recommended category allocations from safe-to-spend total
        $allocations = [
            [
                'label' => 'Kewajiban & Tagihan',
                'amount' => round($upcomingLiabilitiesTotal, 2),
                'color' => '#c8282f',
                'description' => 'Dialokasikan otomatis sesuai jatuh tempo',
            ],
            [
                'label' => 'Target Tabungan (' . round($savingsTargetPct) . '%)',
                'amount' => $savingsReserve,
                'color' => '#1b8a3b',
                'description' => 'Disisihkan dari ekspektasi pemasukan',
            ],
            [
                'label' => 'Dana Penyangga (Buffer)',
                'amount' => round($safetyBuffer, 2),
                'color' => '#0f5fa6',
                'description' => 'Saldo minimum aman di rekening cair',
            ],
            [
                'label' => 'Aman Dibelanjakan (Discretionary)',
                'amount' => $safeTotalSpend,
                'color' => '#9fe870',
                'description' => 'Boleh dipakai tanpa mengganggu tenggat bayar',
            ],
        ];

        // Build weekly end-of-week target plan ("tiap akhir minggu harus punya berapa")
        $weeklyPlan = $this->buildWeeklyPlan(
            $liquidBalance,
            $safetyBuffer,
            $liabilities,
            $schedules,
            $today,
            $actualHorizonDays
        );

        return [
            'horizon_days' => $actualHorizonDays,
            'horizon_start' => $today->toDateString(),
            'horizon_end' => $horizonEnd->toDateString(),
            'generated_at' => now()->toIso8601String(),
            'status' => $status,
            'summary' => [
                'current_liquid_balance' => round($liquidBalance, 2),
                'total_net_worth' => round($totalNetWorth, 2),
                'total_upcoming_liabilities' => round($upcomingLiabilitiesTotal, 2),
                'overdue_liabilities_total' => round($overdueTotal, 2),
                'expected_income_in_horizon' => round($expectedIncomeTotal, 2),
                'savings_reserve' => $savingsReserve,
                'safety_buffer' => round($safetyBuffer, 2),
                'savings_target_pct' => $savingsTargetPct,
                'min_projected_balance' => round($minProjectedBalance, 2),
                'projected_end_balance' => $endBalance,
                'deficit_amount' => $minProjectedBalance < 0 ? round(abs($minProjectedBalance), 2) : 0.0,
                'safe_to_spend_total' => $safeTotalSpend,
                'safe_to_spend_daily' => $safeDailySpend,
                'safe_to_spend_weekly' => $safeWeeklySpend,
            ],
            'bottleneck' => $tightestBottleneck,
            'lowest_point' => $bottleneckEvent,
            'timeline' => $timeline,
            'weekly_plan' => $weeklyPlan,
            'allocations' => $allocations,
        ];
    }

    /**
     * Build week-by-week end-of-week target balance plan so the user knows
     * how much cash they must hold every Sunday to pay all upcoming liabilities safely.
     */
    private function buildWeeklyPlan(
        float $liquidBalance,
        float $safetyBuffer,
        $liabilities,
        $schedules,
        Carbon $today,
        int $horizonDays
    ): array {
        $numWeeks = max(2, (int) ceil($horizonDays / 7));
        $firstSunday = $today->copy()->endOfWeek(Carbon::SUNDAY)->startOfDay();
        $planEnd = $firstSunday->copy()->addWeeks($numWeeks - 1);
        // Lookahead covers 1 week past the last displayed Sunday so every week sees its next week's bills
        $lookaheadEnd = $planEnd->copy()->addDays(7);

        // Expand all liabilities (including recurring future cycles within lookahead)
        $expandedLiabilities = [];
        foreach ($liabilities as $liability) {
            $remaining = $liability->remaining_amount;
            if ($remaining <= 0) {
                continue;
            }

            $dueDate = Carbon::parse($liability->due_date)->startOfDay();
            $effectiveDate = $dueDate->lt($today) ? $today->copy() : $dueDate->copy();

            if ($effectiveDate->lte($lookaheadEnd)) {
                $expandedLiabilities[] = [
                    'id' => $liability->id,
                    'name' => $liability->name,
                    'due_date' => $effectiveDate->copy(),
                    'original_date' => $dueDate->toDateString(),
                    'amount' => $remaining,
                    'cycle_label' => $liability->is_recurring && $liability->recurrence_total
                        ? ($liability->recurrence_current ?? 1) . '/' . $liability->recurrence_total
                        : null,
                ];
            }

            // Project future recurring cycles
            if ($liability->is_recurring && in_array($liability->recurrence_interval, ['monthly', 'yearly'], true)) {
                $cycle = (int) ($liability->recurrence_current ?? 1);
                $maxCycle = $liability->recurrence_total ? (int) $liability->recurrence_total : null;
                $cursor = $dueDate->copy();
                $guard = 0;

                while ($guard < 24) {
                    $cycle++;
                    if ($maxCycle !== null && $cycle > $maxCycle) {
                        break;
                    }
                    $cursor = $liability->recurrence_interval === 'yearly'
                        ? $cursor->copy()->addYear()
                        : $cursor->copy()->addMonthNoOverflow();

                    if ($cursor->gt($lookaheadEnd)) {
                        break;
                    }
                    if ($cursor->gte($today)) {
                        $expandedLiabilities[] = [
                            'id' => $liability->id,
                            'name' => $liability->name,
                            'due_date' => $cursor->copy(),
                            'original_date' => $cursor->toDateString(),
                            'amount' => (float) $liability->total_amount,
                            'cycle_label' => $maxCycle ? "{$cycle}/{$maxCycle}" : null,
                        ];
                    }
                    $guard++;
                }
            }
        }

        // Expand scheduled incomes up to the end of the displayed weeks
        $expandedIncomes = [];
        foreach ($schedules as $schedule) {
            foreach ($this->expandIncomeOccurrences($schedule->expected_date, $schedule->frequency, $today, $planEnd) as $occ) {
                $expandedIncomes[] = [
                    'date' => $occ->copy(),
                    'amount' => (float) $schedule->amount,
                ];
            }
        }

        $weeks = [];
        for ($w = 1; $w <= $numWeeks; $w++) {
            $weekEnd = $firstSunday->copy()->addWeeks($w - 1);
            $weekStart = $w === 1 ? $today->copy() : $weekEnd->copy()->subDays(6);
            $nextWeekStart = $weekEnd->copy()->addDay();
            $nextWeekEnd = $weekEnd->copy()->addDays(7);

            $dueThisWeekItems = [];
            $dueThisWeekTotal = 0.0;
            $dueNextWeekItems = [];
            $dueNextWeekTotal = 0.0;
            $cumulativeLiabilitiesBeforeWeek = 0.0;
            $cumulativeLiabilitiesThroughWeek = 0.0;

            foreach ($expandedLiabilities as $item) {
                /** @var Carbon $d */
                $d = $item['due_date'];
                $amt = (float) $item['amount'];

                if ($d->lt($weekStart)) {
                    $cumulativeLiabilitiesBeforeWeek += $amt;
                }
                if ($d->lte($weekEnd)) {
                    $cumulativeLiabilitiesThroughWeek += $amt;
                }

                if ($d->gte($weekStart) && $d->lte($weekEnd)) {
                    $dueThisWeekTotal += $amt;
                    $dueThisWeekItems[] = [
                        'name' => $item['name'],
                        'amount' => round($amt, 2),
                        'due_date' => $item['original_date'],
                        'cycle_label' => $item['cycle_label'],
                    ];
                } elseif ($d->gte($nextWeekStart) && $d->lte($nextWeekEnd)) {
                    $dueNextWeekTotal += $amt;
                    $dueNextWeekItems[] = [
                        'name' => $item['name'],
                        'amount' => round($amt, 2),
                        'due_date' => $item['original_date'],
                        'cycle_label' => $item['cycle_label'],
                    ];
                }
            }

            $cumulativeIncomeThroughWeek = 0.0;
            foreach ($expandedIncomes as $inc) {
                if ($inc['date']->lte($weekEnd)) {
                    $cumulativeIncomeThroughWeek += $inc['amount'];
                }
            }

            $availableBeforeThisWeekBills = round($liquidBalance + $cumulativeIncomeThroughWeek - $cumulativeLiabilitiesBeforeWeek, 2);
            $projectedBalance = round($liquidBalance + $cumulativeIncomeThroughWeek - $cumulativeLiabilitiesThroughWeek, 2);
            $requiredEndOfWeek = round($dueThisWeekTotal + $dueNextWeekTotal, 2);
            $requiredWithBuffer = round($requiredEndOfWeek + $safetyBuffer, 2);
            $diff = round($availableBeforeThisWeekBills - $requiredEndOfWeek, 2);

            $weekStatus = 'safe';
            if ($availableBeforeThisWeekBills < $requiredEndOfWeek) {
                $weekStatus = 'shortfall';
            } elseif ($availableBeforeThisWeekBills < $requiredWithBuffer) {
                $weekStatus = 'tight';
            }

            $weeks[] = [
                'week_number' => $w,
                'week_start' => $weekStart->toDateString(),
                'week_end' => $weekEnd->toDateString(),
                'due_this_week_total' => round($dueThisWeekTotal, 2),
                'due_this_week_items' => $dueThisWeekItems,
                'due_next_week_total' => round($dueNextWeekTotal, 2),
                'due_next_week_items' => $dueNextWeekItems,
                'required_balance_end_of_week' => $requiredEndOfWeek,
                'required_with_buffer' => $requiredWithBuffer,
                'projected_balance_end_of_week' => $projectedBalance,
                'shortfall' => $diff < 0 ? round(abs($diff), 2) : 0.0,
                'surplus' => $diff > 0 ? $diff : 0.0,
                'status' => $weekStatus,
            ];
        }

        return $weeks;
    }

    /**
     * Expand an income schedule into all occurrences falling inside [today, horizonEnd].
     *
     * @return Carbon[]
     */
    private function expandIncomeOccurrences($expectedDate, string $frequency, Carbon $today, Carbon $horizonEnd): array
    {
        $cursor = Carbon::parse($expectedDate)->startOfDay();
        $dates = [];

        if ($frequency === 'once') {
            if ($cursor->gte($today) && $cursor->lte($horizonEnd)) {
                $dates[] = $cursor->copy();
            }

            return $dates;
        }

        // Advance cursor until it reaches >= today
        $guard = 0;
        while ($cursor->lt($today) && $guard < 500) {
            $cursor = $this->stepDate($cursor, $frequency);
            $guard++;
        }

        while ($cursor->lte($horizonEnd) && $guard < 600) {
            $dates[] = $cursor->copy();
            $cursor = $this->stepDate($cursor, $frequency);
            $guard++;
        }

        return $dates;
    }

    private function stepDate(Carbon $date, string $frequency): Carbon
    {
        return match ($frequency) {
            'weekly' => $date->copy()->addWeek(),
            'biweekly' => $date->copy()->addWeeks(2),
            'monthly' => $date->copy()->addMonthNoOverflow(),
            default => $date->copy()->addYear(),
        };
    }
}
