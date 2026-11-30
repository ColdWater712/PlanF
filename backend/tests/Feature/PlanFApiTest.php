<?php

namespace Tests\Feature;

use Carbon\Carbon;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlanFApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_login_and_dashboard_and_auto_budget_work(): void
    {
        $this->seed(DatabaseSeeder::class);

        $login = $this->postJson('/api/auth/demo');
        $login->assertOk()->assertJsonStructure(['user', 'token']);
        $token = $login->json('token');

        $headers = ['Authorization' => 'Bearer ' . $token];

        // Dashboard
        $dash = $this->withHeaders($headers)->getJson('/api/dashboard');
        $dash->assertOk()->assertJsonStructure([
            'monthly_summary' => ['income', 'expense', 'net_cashflow'],
            'auto_budget' => [
                'status',
                'summary' => [
                    'current_liquid_balance',
                    'safe_to_spend_daily',
                    'safe_to_spend_weekly',
                    'safe_to_spend_total',
                ],
                'timeline',
                'weekly_plan' => [
                    '*' => [
                        'week_number',
                        'week_start',
                        'week_end',
                        'due_this_week_total',
                        'due_next_week_total',
                        'required_balance_end_of_week',
                        'projected_balance_end_of_week',
                        'status',
                    ],
                ],
            ],
            'trend',
            'upcoming_liabilities',
            'recent_transactions',
        ]);

        // Auto-budget what-if simulation
        $simSmall = $this->withHeaders($headers)->postJson('/api/auto-budget/simulate', [
            'name' => 'Kopi & Buku',
            'amount' => 100000,
            'date' => Carbon::today()->toDateString(),
            'horizon_days' => 30,
        ]);
        $simSmall->assertOk()->assertJsonPath('can_afford_on_time', true);

        $simHuge = $this->withHeaders($headers)->postJson('/api/auto-budget/simulate', [
            'name' => 'Beli Motor Cash',
            'amount' => 50000000,
            'date' => Carbon::today()->toDateString(),
            'horizon_days' => 30,
        ]);
        $simHuge->assertOk()->assertJsonPath('can_afford_on_time', false);
        $this->assertGreaterThan(0, $simHuge->json('deficit_amount'));
    }

    public function test_register_transaction_and_liability_payment_flow(): void
    {
        $reg = $this->postJson('/api/auth/register', [
            'name' => 'Test User',
            'email' => 'test@planf.id',
            'password' => 'secret1234',
            'password_confirmation' => 'secret1234',
        ]);
        $reg->assertCreated();
        $headers = ['Authorization' => 'Bearer ' . $reg->json('token')];

        $accounts = $this->withHeaders($headers)->getJson('/api/accounts')->assertOk()->json('data');
        $accountId = $accounts[0]['id'];

        // Record income
        $this->withHeaders($headers)->postJson('/api/transactions', [
            'account_id' => $accountId,
            'type' => 'income',
            'amount' => 5000000,
            'transaction_date' => Carbon::today()->toDateString(),
            'description' => 'Gaji Awal',
        ])->assertCreated();

        // Create recurring liability with 2-month limit
        $lib = $this->withHeaders($headers)->postJson('/api/liabilities', [
            'name' => 'Sewa Kos',
            'category' => 'bill',
            'total_amount' => 1500000,
            'due_date' => Carbon::today()->addDays(5)->toDateString(),
            'priority' => 'critical',
            'is_recurring' => true,
            'recurrence_interval' => 'monthly',
            'recurrence_total' => 2,
        ])->assertCreated()->json('data');

        // Update liability settings via PUT
        $this->withHeaders($headers)->putJson("/api/liabilities/{$lib['id']}", [
            'name' => 'Sewa Kos Updated',
            'recurrence_total' => 2,
            'recurrence_current' => 1,
        ])->assertOk()->assertJsonPath('data.name', 'Sewa Kos Updated');

        // Pay period 1 in full -> should mark paid, deduct account balance, and schedule period 2/2
        $pay = $this->withHeaders($headers)->postJson("/api/liabilities/{$lib['id']}/pay", [
            'amount' => 1500000,
            'account_id' => $accountId,
        ])->assertOk();

        $pay->assertJsonPath('liability.status', 'paid');
        $pay->assertJsonPath('next_recurring_liability.recurrence_current', 2);
        $pay->assertJsonPath('next_recurring_liability.recurrence_total', 2);

        // Pay period 2 in full -> final period, should NOT create period 3
        $secondId = $pay->json('next_recurring_liability.id');
        $pay2 = $this->withHeaders($headers)->postJson("/api/liabilities/{$secondId}/pay", [
            'amount' => 1500000,
            'account_id' => $accountId,
        ])->assertOk();

        $pay2->assertJsonPath('liability.status', 'paid');
        $this->assertNull($pay2->json('next_recurring_liability'));

        $updatedAccounts = $this->withHeaders($headers)->getJson('/api/accounts')->json('data');
        $this->assertEquals(2000000, $updatedAccounts[0]['balance']);

        // Login with remember=true and check passkey options + unknown credential 404
        $loginRemember = $this->postJson('/api/auth/login', [
            'email' => 'test@planf.id',
            'password' => 'secret1234',
            'remember' => true,
        ])->assertOk()->assertJsonPath('remember', true);

        $rememberHeaders = ['Authorization' => 'Bearer ' . $loginRemember->json('token')];

        $this->withHeaders($rememberHeaders)
            ->postJson('/api/auth/passkey/register/options')
            ->assertOk()
            ->assertJsonStructure(['challenge', 'rp' => ['id', 'name'], 'user' => ['id', 'name']]);

        $this->postJson('/api/auth/passkey/login/options')
            ->assertOk()
            ->assertJsonStructure(['challenge', 'rpId', 'allowCredentials']);

        $this->postJson('/api/auth/passkey/login/verify', [
            'id' => 'unknown-credential-id',
            'response' => [
                'clientDataJSON' => 'e30',
                'authenticatorData' => 'e30',
                'signature' => 'e30',
            ],
        ])->assertNotFound();
    }
}
