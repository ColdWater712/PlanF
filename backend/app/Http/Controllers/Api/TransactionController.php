<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\Transaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TransactionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = $request->user()->transactions()
            ->with(['account:id,name,type,color', 'category:id,name,color,icon', 'liability:id,name']);

        if ($type = $request->query('type')) {
            $query->where('type', $type);
        }
        if ($categoryId = $request->query('category_id')) {
            $query->where('category_id', $categoryId);
        }
        if ($accountId = $request->query('account_id')) {
            $query->where('account_id', $accountId);
        }
        if ($month = $request->query('month')) {
            // Format YYYY-MM
            $query->where('transaction_date', 'like', $month . '%');
        }
        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('description', 'like', "%{$search}%")
                    ->orWhere('notes', 'like', "%{$search}%");
            });
        }

        $transactions = $query
            ->orderBy('transaction_date', 'desc')
            ->orderBy('id', 'desc')
            ->limit(200)
            ->get();

        $totalIncome = $transactions->where('type', 'income')->sum('amount');
        $totalExpense = $transactions->where('type', 'expense')->sum('amount');

        return response()->json([
            'data' => $transactions,
            'totals' => [
                'income' => round((float) $totalIncome, 2),
                'expense' => round((float) $totalExpense, 2),
                'net' => round((float) ($totalIncome - $totalExpense), 2),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'account_id' => ['required', 'integer'],
            'category_id' => ['nullable', 'integer'],
            'type' => ['required', 'in:income,expense'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'transaction_date' => ['required', 'date'],
            'description' => ['required', 'string', 'max:200'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $user = $request->user();
        $account = $user->accounts()->findOrFail($validated['account_id']);

        if (! empty($validated['category_id'])) {
            $user->categories()->findOrFail($validated['category_id']);
        }

        $transaction = DB::transaction(function () use ($user, $account, $validated) {
            $tx = Transaction::create([
                'user_id' => $user->id,
                'account_id' => $account->id,
                'category_id' => $validated['category_id'] ?? null,
                'type' => $validated['type'],
                'amount' => $validated['amount'],
                'transaction_date' => $validated['transaction_date'],
                'description' => $validated['description'],
                'notes' => $validated['notes'] ?? null,
            ]);

            $delta = $validated['type'] === 'income' ? (float) $validated['amount'] : -(float) $validated['amount'];
            $account->increment('balance', $delta);

            return $tx;
        });

        return response()->json([
            'data' => $transaction->load(['account:id,name,type,color', 'category:id,name,color,icon']),
        ], 201);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $transaction = $user->transactions()->findOrFail($id);

        DB::transaction(function () use ($transaction) {
            $account = Account::find($transaction->account_id);
            if ($account) {
                $reverseDelta = $transaction->type === 'income' ? -(float) $transaction->amount : (float) $transaction->amount;
                $account->increment('balance', $reverseDelta);
            }
            $transaction->delete();
        });

        return response()->json(['message' => 'Transaksi dihapus dan saldo akun disesuaikan.']);
    }
}
