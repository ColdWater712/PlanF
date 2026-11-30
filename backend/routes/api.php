<?php

use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AutoBudgetController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\IncomeScheduleController;
use App\Http\Controllers\Api\LiabilityController;
use App\Http\Controllers\Api\PasskeyController;
use App\Http\Controllers\Api\SavingsGoalController;
use App\Http\Controllers\Api\TransactionController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'ok', 'app' => 'PlanF API']));

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/demo', [AuthController::class, 'demoLogin']);
    Route::post('/passkey/login/options', [PasskeyController::class, 'loginOptions']);
    Route::post('/passkey/login/verify', [PasskeyController::class, 'loginVerify']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::put('/auth/settings', [AuthController::class, 'updateSettings']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/passkeys', [PasskeyController::class, 'index']);
    Route::post('/auth/passkey/register/options', [PasskeyController::class, 'registerOptions']);
    Route::post('/auth/passkey/register/verify', [PasskeyController::class, 'registerVerify']);
    Route::delete('/auth/passkeys/{id}', [PasskeyController::class, 'destroy']);

    Route::get('/dashboard', [DashboardController::class, 'index']);

    Route::get('/auto-budget', [AutoBudgetController::class, 'show']);
    Route::post('/auto-budget/simulate', [AutoBudgetController::class, 'simulate']);

    Route::get('/transactions', [TransactionController::class, 'index']);
    Route::post('/transactions', [TransactionController::class, 'store']);
    Route::delete('/transactions/{id}', [TransactionController::class, 'destroy']);

    Route::get('/liabilities', [LiabilityController::class, 'index']);
    Route::post('/liabilities', [LiabilityController::class, 'store']);
    Route::put('/liabilities/{id}', [LiabilityController::class, 'update']);
    Route::post('/liabilities/{id}/pay', [LiabilityController::class, 'pay']);
    Route::delete('/liabilities/{id}', [LiabilityController::class, 'destroy']);

    Route::get('/income-schedules', [IncomeScheduleController::class, 'index']);
    Route::post('/income-schedules', [IncomeScheduleController::class, 'store']);
    Route::put('/income-schedules/{id}', [IncomeScheduleController::class, 'update']);
    Route::delete('/income-schedules/{id}', [IncomeScheduleController::class, 'destroy']);

    Route::get('/accounts', [AccountController::class, 'index']);
    Route::post('/accounts', [AccountController::class, 'store']);
    Route::put('/accounts/{id}', [AccountController::class, 'update']);
    Route::delete('/accounts/{id}', [AccountController::class, 'destroy']);

    Route::get('/categories', [CategoryController::class, 'index']);
    Route::post('/categories', [CategoryController::class, 'store']);
    Route::put('/categories/{id}', [CategoryController::class, 'update']);
    Route::delete('/categories/{id}', [CategoryController::class, 'destroy']);

    Route::get('/savings-goals', [SavingsGoalController::class, 'index']);
    Route::post('/savings-goals', [SavingsGoalController::class, 'store']);
    Route::post('/savings-goals/{id}/contribute', [SavingsGoalController::class, 'contribute']);
    Route::delete('/savings-goals/{id}', [SavingsGoalController::class, 'destroy']);
});
