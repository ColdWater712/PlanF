<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Liability;
use App\Models\Transaction;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LiabilityController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        // Automatically mark past-due unpaid/partial items as overdue
        $user->liabilities()
            ->whereIn('status', ['unpaid', 'partial'])
            ->where('due_date', '<', Carbon::today()->toDateString())
            ->update(['status' => 'overdue']);

        $query = $user->liabilities();

        if ($status = $request->query('status')) {
            if ($status === 'active') {
                $query->whereIn('status', ['unpaid', 'partial', 'overdue']);
            } else {
                $query->where('status', $status);
            }
        }

        $liabilities = $query
            ->orderByRaw("FIELD(status, 'overdue', 'unpaid', 'partial', 'paid')")
            ->orderBy('due_date', 'asc')
            ->get();

        $all = $user->liabilities()->get();
        $active = $all->whereIn('status', ['unpaid', 'partial', 'overdue']);

        return response()->json([
            'data' => $liabilities,
            'summary' => [
                'total_unpaid_remaining' => round((float) $active->sum('remaining_amount'), 2),
                'overdue_count' => $all->where('status', 'overdue')->count(),
                'overdue_amount' => round((float) $all->where('status', 'overdue')->sum('remaining_amount'), 2),
                'due_within_7_days_count' => $active->filter(fn ($l) => $l->days_until_due >= 0 && $l->days_until_due <= 7)->count(),
                'due_within_7_days_amount' => round((float) $active->filter(fn ($l) => $l->days_until_due >= 0 && $l->days_until_due <= 7)->sum('remaining_amount'), 2),
                'paid_count' => $all->where('status', 'paid')->count(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'category' => ['required', 'in:bill,installment,debt,subscription,tax,other'],
            'total_amount' => ['required', 'numeric', 'min:1'],
            'paid_amount' => ['nullable', 'numeric', 'min:0'],
            'due_date' => ['required', 'date'],
            'priority' => ['required', 'in:critical,high,medium,low'],
            'is_recurring' => ['boolean'],
            'recurrence_interval' => ['nullable', 'in:none,monthly,yearly'],
            'recurrence_total' => ['nullable', 'integer', 'min:1', 'max:360'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $isRecurring = (bool) ($validated['is_recurring'] ?? false);

        $liability = new Liability([
            'user_id' => $request->user()->id,
            'name' => $validated['name'],
            'category' => $validated['category'],
            'total_amount' => $validated['total_amount'],
            'paid_amount' => min((float) $validated['total_amount'], (float) ($validated['paid_amount'] ?? 0)),
            'due_date' => $validated['due_date'],
            'priority' => $validated['priority'],
            'is_recurring' => $isRecurring,
            'recurrence_interval' => $isRecurring ? ($validated['recurrence_interval'] ?? 'monthly') : 'none',
            'recurrence_total' => $isRecurring && ! empty($validated['recurrence_total']) ? (int) $validated['recurrence_total'] : null,
            'recurrence_current' => 1,
            'notes' => $validated['notes'] ?? null,
        ]);
        $liability->syncStatus();
        $liability->save();

        return response()->json(['data' => $liability], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $liability = $request->user()->liabilities()->findOrFail($id);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:150'],
            'category' => ['sometimes', 'in:bill,installment,debt,subscription,tax,other'],
            'total_amount' => ['sometimes', 'numeric', 'min:1'],
            'due_date' => ['sometimes', 'date'],
            'priority' => ['sometimes', 'in:critical,high,medium,low'],
            'is_recurring' => ['sometimes', 'boolean'],
            'recurrence_interval' => ['sometimes', 'in:none,monthly,yearly'],
            'recurrence_total' => ['nullable', 'integer', 'min:1', 'max:360'],
            'recurrence_current' => ['sometimes', 'integer', 'min:1', 'max:360'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        if (array_key_exists('is_recurring', $validated) && ! $validated['is_recurring']) {
            $validated['recurrence_interval'] = 'none';
            $validated['recurrence_total'] = null;
            $validated['recurrence_current'] = 1;
        }

        $liability->fill($validated);
        $liability->syncStatus();
        $liability->save();

        return response()->json(['data' => $liability->fresh()]);
    }

    public function pay(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $liability = $user->liabilities()->findOrFail($id);

        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'account_id' => ['required', 'integer'],
            'payment_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $account = $user->accounts()->findOrFail($validated['account_id']);
        $payAmount = min((float) $validated['amount'], $liability->remaining_amount);

        if ($payAmount <= 0) {
            return response()->json(['message' => 'Kewajiban ini sudah lunas.'], 422);
        }

        $result = DB::transaction(function () use ($user, $liability, $account, $payAmount, $validated) {
            $billCategory = $user->categories()
                ->where('type', 'expense')
                ->where('name', 'like', '%Tagihan%')
                ->first();

            $transaction = Transaction::create([
                'user_id' => $user->id,
                'account_id' => $account->id,
                'category_id' => $billCategory?->id,
                'liability_id' => $liability->id,
                'type' => 'expense',
                'amount' => $payAmount,
                'transaction_date' => $validated['payment_date'] ?? Carbon::today()->toDateString(),
                'description' => 'Pembayaran: ' . $liability->name,
                'notes' => $validated['notes'] ?? null,
            ]);

            $account->decrement('balance', $payAmount);

            $liability->paid_amount = round((float) $liability->paid_amount + $payAmount, 2);
            $liability->syncStatus();
            $liability->save();

            // If recurring and now fully paid, automatically schedule next period's liability (respecting recurrence_total)
            $nextLiability = null;
            $currentCycle = (int) ($liability->recurrence_current ?? 1);
            $hasNextCycle = $liability->recurrence_total === null || $currentCycle < (int) $liability->recurrence_total;

            if ($liability->status === 'paid' && $liability->is_recurring && $liability->recurrence_interval !== 'none' && $hasNextCycle) {
                $nextDue = Carbon::parse($liability->due_date);
                $nextDue = $liability->recurrence_interval === 'yearly'
                    ? $nextDue->addYear()
                    : $nextDue->addMonthNoOverflow();

                $nextLiability = Liability::create([
                    'user_id' => $user->id,
                    'name' => $liability->name,
                    'category' => $liability->category,
                    'total_amount' => $liability->total_amount,
                    'paid_amount' => 0,
                    'due_date' => $nextDue->toDateString(),
                    'status' => 'unpaid',
                    'priority' => $liability->priority,
                    'is_recurring' => true,
                    'recurrence_interval' => $liability->recurrence_interval,
                    'recurrence_total' => $liability->recurrence_total,
                    'recurrence_current' => $currentCycle + 1,
                    'notes' => $liability->notes,
                ]);
            }

            return [
                'liability' => $liability->fresh(),
                'transaction' => $transaction,
                'next_recurring_liability' => $nextLiability,
            ];
        });

        return response()->json($result);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $liability = $request->user()->liabilities()->findOrFail($id);
        $liability->delete();

        return response()->json(['message' => 'Kewajiban dihapus.']);
    }
}
