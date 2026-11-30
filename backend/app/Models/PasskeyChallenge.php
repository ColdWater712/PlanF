<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PasskeyChallenge extends Model
{
    protected $fillable = [
        'challenge',
        'user_id',
        'type',
        'rp_id',
        'origin',
        'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
        ];
    }
}
