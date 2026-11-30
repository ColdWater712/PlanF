<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Liability extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'name',
        'category',
        'total_amount',
        'paid_amount',
        'due_date',
        'status',
        'priority',
        'is_recurring',
        'recurrence_interval',
        'recurrence_total',
        'recurrence_current',
        'notes',
    ];

    protected $appends = ['remaining_amount', 'days_until_due'];

    protected function casts(): array
    {
        return [
            'total_amount' => 'float',
            'paid_amount' => 'float',
            'due_date' => 'date:Y-m-d',
            'is_recurring' => 'boolean',
            'recurrence_total' => 'integer',
            'recurrence_current' => 'integer',
        ];
    }

    public function getRemainingAmountAttribute(): float
    {
        return max(0.0, round((float) $this->total_amount - (float) $this->paid_amount, 2));
    }

    public function getDaysUntilDueAttribute(): int
    {
        $today = Carbon::today();
        $due = Carbon::parse($this->due_date)->startOfDay();

        return (int) $today->diffInDays($due, false);
    }

    public function syncStatus(): void
    {
        $remaining = $this->remaining_amount;
        if ($remaining <= 0) {
            $this->status = 'paid';
        } elseif ($this->due_date && Carbon::parse($this->due_date)->startOfDay()->lt(Carbon::today())) {
            $this->status = 'overdue';
        } elseif ((float) $this->paid_amount > 0) {
            $this->status = 'partial';
        } else {
            $this->status = 'unpaid';
        }
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }
}
