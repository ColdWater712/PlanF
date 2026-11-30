<?php

namespace Database\Seeders;

use App\Models\Account;
use App\Models\Category;
use App\Models\IncomeSchedule;
use App\Models\Liability;
use App\Models\SavingsGoal;
use App\Models\Transaction;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $user = User::updateOrCreate(
            ['email' => 'demo@planf.id'],
            [
                'name' => 'Raka Pratama',
                'password' => Hash::make('password123'),
                'currency' => 'IDR',
                'monthly_savings_target_pct' => 20,
                'safety_buffer_amount' => 1000000,
            ]
        );

        // Reset demo data cleanly if re-seeding
        $user->transactions()->delete();
        $user->liabilities()->delete();
        $user->incomeSchedules()->delete();
        $user->savingsGoals()->delete();
        $user->categories()->delete();
        $user->accounts()->delete();

        $bca = Account::create([
            'user_id' => $user->id,
            'name' => 'Bank BCA Utama',
            'type' => 'bank',
            'balance' => 8450000,
            'color' => '#0f5fa6',
            'is_liquid' => true,
        ]);

        $gopay = Account::create([
            'user_id' => $user->id,
            'name' => 'GoPay & QRIS',
            'type' => 'ewallet',
            'balance' => 1350000,
            'color' => '#1b8a3b',
            'is_liquid' => true,
        ]);

        $cash = Account::create([
            'user_id' => $user->id,
            'name' => 'Dompet Tunai',
            'type' => 'cash',
            'balance' => 650000,
            'color' => '#b86700',
            'is_liquid' => true,
        ]);

        $invest = Account::create([
            'user_id' => $user->id,
            'name' => 'Bibit Reksadana',
            'type' => 'investment',
            'balance' => 24500000,
            'color' => '#054d28',
            'is_liquid' => false,
        ]);

        // Categories
        $catGaji = Category::create(['user_id' => $user->id, 'name' => 'Gaji Bulanan', 'type' => 'income', 'icon' => 'briefcase', 'color' => '#1b8a3b']);
        $catFreelance = Category::create(['user_id' => $user->id, 'name' => 'Proyek Freelance', 'type' => 'income', 'icon' => 'laptop', 'color' => '#0f5fa6']);
        $catMakan = Category::create(['user_id' => $user->id, 'name' => 'Makan & Minum', 'type' => 'expense', 'icon' => 'utensils', 'color' => '#d97706', 'monthly_budget_limit' => 2500000]);
        $catTransport = Category::create(['user_id' => $user->id, 'name' => 'Transportasi', 'type' => 'expense', 'icon' => 'car', 'color' => '#0284c7', 'monthly_budget_limit' => 900000]);
        $catTagihan = Category::create(['user_id' => $user->id, 'name' => 'Tagihan & Cicilan', 'type' => 'expense', 'icon' => 'receipt', 'color' => '#c8282f', 'monthly_budget_limit' => 5500000]);
        $catBelanja = Category::create(['user_id' => $user->id, 'name' => 'Kebutuhan Rumah', 'type' => 'expense', 'icon' => 'shopping-bag', 'color' => '#059669', 'monthly_budget_limit' => 1500000]);
        $catHiburan = Category::create(['user_id' => $user->id, 'name' => 'Hiburan & Kopi', 'type' => 'expense', 'icon' => 'coffee', 'color' => '#b45309', 'monthly_budget_limit' => 800000]);

        $today = Carbon::today();

        // Scheduled Incomes (crucial for Automatic Budgeting!)
        IncomeSchedule::create([
            'user_id' => $user->id,
            'account_id' => $bca->id,
            'name' => 'Gaji Bulanan PT Teknologi',
            'amount' => 12500000,
            'expected_date' => $today->copy()->addDays(25)->toDateString(),
            'frequency' => 'monthly',
            'is_active' => true,
            'notes' => 'Masuk rutin setiap tanggal 25',
        ]);

        IncomeSchedule::create([
            'user_id' => $user->id,
            'account_id' => $bca->id,
            'name' => 'Retainer Freelance UI/UX',
            'amount' => 3000000,
            'expected_date' => $today->copy()->addDays(11)->toDateString(),
            'frequency' => 'monthly',
            'is_active' => true,
            'notes' => 'Invoice klien bulanan',
        ]);

        // Liabilities with realistic upcoming deadlines
        $liabilities = [
            [
                'name' => 'Sewa Apartemen / Kos Bulanan',
                'category' => 'bill',
                'total_amount' => 2800000,
                'paid_amount' => 0,
                'due_date' => $today->copy()->addDays(3)->toDateString(),
                'status' => 'unpaid',
                'priority' => 'critical',
                'is_recurring' => true,
                'recurrence_interval' => 'monthly',
                'notes' => 'Transfer ke pemilik unit sebelum tgl 4',
            ],
            [
                'name' => 'Cicilan Motor Honda ADV',
                'category' => 'installment',
                'total_amount' => 1650000,
                'paid_amount' => 0,
                'due_date' => $today->copy()->addDays(7)->toDateString(),
                'status' => 'unpaid',
                'priority' => 'critical',
                'is_recurring' => true,
                'recurrence_interval' => 'monthly',
                'notes' => 'Autodebet FIFGROUP',
            ],
            [
                'name' => 'Listrik PLN & Internet Fiber',
                'category' => 'bill',
                'total_amount' => 720000,
                'paid_amount' => 0,
                'due_date' => $today->copy()->addDays(14)->toDateString(),
                'status' => 'unpaid',
                'priority' => 'high',
                'is_recurring' => true,
                'recurrence_interval' => 'monthly',
                'notes' => 'Token listrik + IndiHome',
            ],
            [
                'name' => 'Tagihan Kartu Kredit BCA',
                'category' => 'debt',
                'total_amount' => 2400000,
                'paid_amount' => 600000,
                'due_date' => $today->copy()->addDays(19)->toDateString(),
                'status' => 'partial',
                'priority' => 'high',
                'is_recurring' => false,
                'recurrence_interval' => 'none',
                'notes' => 'Bayar lunas agar bebas bunga',
            ],
            [
                'name' => 'Langganan Cloud, Spotify & Gym',
                'category' => 'subscription',
                'total_amount' => 450000,
                'paid_amount' => 0,
                'due_date' => $today->copy()->addDays(22)->toDateString(),
                'status' => 'unpaid',
                'priority' => 'medium',
                'is_recurring' => true,
                'recurrence_interval' => 'monthly',
                'notes' => 'Paket bulanan rutin',
            ],
            [
                'name' => 'Iuran BPJS Kesehatan',
                'category' => 'bill',
                'total_amount' => 150000,
                'paid_amount' => 150000,
                'due_date' => $today->copy()->subDays(5)->toDateString(),
                'status' => 'paid',
                'priority' => 'high',
                'is_recurring' => true,
                'recurrence_interval' => 'monthly',
                'notes' => 'Sudah lunas bulan ini',
            ],
        ];

        foreach ($liabilities as $item) {
            Liability::create(array_merge(['user_id' => $user->id], $item));
        }

        // Historical & current month transactions
        $txData = [
            // 2 months ago
            [$bca->id, $catGaji->id, 'income', 12500000, 62, 'Gaji Bulanan PT Teknologi'],
            [$bca->id, $catTagihan->id, 'expense', 5170000, 58, 'Bayar Sewa, Motor & Utilitas'],
            [$gopay->id, $catMakan->id, 'expense', 2150000, 52, 'Makan harian & groceries'],
            [$gopay->id, $catTransport->id, 'expense', 780000, 48, 'Bensin & tol bulanan'],
            // 1 month ago
            [$bca->id, $catGaji->id, 'income', 12500000, 32, 'Gaji Bulanan PT Teknologi'],
            [$bca->id, $catFreelance->id, 'income', 3000000, 26, 'Retainer Freelance UI/UX'],
            [$bca->id, $catTagihan->id, 'expense', 5250000, 25, 'Sewa, Cicilan Motor & Listrik'],
            [$gopay->id, $catMakan->id, 'expense', 2380000, 21, 'Makan harian & bahan masak'],
            [$cash->id, $catHiburan->id, 'expense', 640000, 18, 'Nongkrong & kopi akhir pekan'],
            [$bca->id, $catBelanja->id, 'expense', 1120000, 15, 'Belanja bulanan supermarket'],
            // This month
            [$bca->id, $catGaji->id, 'income', 12500000, 5, 'Gaji Bulanan PT Teknologi'],
            [$bca->id, $catTagihan->id, 'expense', 150000, 5, 'Iuran BPJS Kesehatan'],
            [$gopay->id, $catMakan->id, 'expense', 685000, 4, 'Makan siang kantor & makan malam'],
            [$gopay->id, $catTransport->id, 'expense', 245000, 3, 'Isi Pertamax & parkir'],
            [$bca->id, $catBelanja->id, 'expense', 490000, 2, 'Belanja kebutuhan rumah tangga'],
            [$cash->id, $catHiburan->id, 'expense', 165000, 1, 'Kopi & buku finansial'],
            [$bca->id, $catTagihan->id, 'expense', 600000, 1, 'Cicilan awal Kartu Kredit BCA'],
        ];

        foreach ($txData as [$accId, $catId, $type, $amount, $daysAgo, $desc]) {
            Transaction::create([
                'user_id' => $user->id,
                'account_id' => $accId,
                'category_id' => $catId,
                'type' => $type,
                'amount' => $amount,
                'transaction_date' => $today->copy()->subDays($daysAgo)->toDateString(),
                'description' => $desc,
            ]);
        }

        // Savings Goals
        SavingsGoal::create([
            'user_id' => $user->id,
            'name' => 'Dana Darurat 6 Bulan',
            'target_amount' => 45000000,
            'current_amount' => 24500000,
            'deadline' => $today->copy()->addMonths(8)->toDateString(),
            'priority' => 'high',
            'color' => '#1b8a3b',
        ]);

        SavingsGoal::create([
            'user_id' => $user->id,
            'name' => 'DP Rumah Pertama',
            'target_amount' => 120000000,
            'current_amount' => 38000000,
            'deadline' => $today->copy()->addMonths(24)->toDateString(),
            'priority' => 'high',
            'color' => '#0f5fa6',
        ]);

        SavingsGoal::create([
            'user_id' => $user->id,
            'name' => 'Liburan ke Jepang',
            'target_amount' => 22000000,
            'current_amount' => 9500000,
            'deadline' => $today->copy()->addMonths(10)->toDateString(),
            'priority' => 'medium',
            'color' => '#b86700',
        ]);
    }
}
