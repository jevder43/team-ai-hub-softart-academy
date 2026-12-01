<?php

declare(strict_types=1);

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AiCatalogController;
use App\Http\Controllers\Api\AiCategoryController;
use App\Http\Controllers\Api\AiToolReviewController;
use App\Http\Controllers\Api\AiToolScreenshotController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\TwoFactorController;
use App\Http\Middleware\EnsureOwnerWithTwoFactor;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json(['application' => 'Team AI Hub', 'status' => 'running']));

// All API routes intentionally live in web.php to use Laravel's session and CSRF middleware.
// Next.js proxies /backend/* to Laravel, keeping cookies same-origin in the browser.
Route::prefix('api')->group(function (): void {
    Route::get('/status', fn () => response()->json(['ok' => true, 'service' => 'Laravel API']));
    Route::get('/csrf', [AuthController::class, 'csrf']);
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:8,1');
    Route::post('/two-factor/challenge', [AuthController::class, 'challenge'])->middleware('throttle:8,1');

    Route::middleware('auth')->group(function (): void {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::post('/two-factor/setup', [TwoFactorController::class, 'setup'])->middleware('throttle:6,1');
        Route::post('/two-factor/confirm', [TwoFactorController::class, 'confirm'])->middleware('throttle:8,1');
        Route::post('/two-factor/disable', [TwoFactorController::class, 'disable'])->middleware('throttle:6,1');
        Route::get('/catalog/options', [AiCatalogController::class, 'options']);
        Route::get('/dashboard', [AiCatalogController::class, 'dashboard']);
        Route::post('/categories', [AiCategoryController::class, 'store'])->middleware('throttle:30,1');
        Route::get('/ai-tools', [AiCatalogController::class, 'index']);
        Route::post('/ai-tools', [AiCatalogController::class, 'store']);
        Route::get('/ai-tools/{aiTool}', [AiCatalogController::class, 'show']);
        Route::get('/ai-tools/{aiTool}/screenshots/{screenshot}', [AiToolScreenshotController::class, 'show']);
        Route::post('/ai-tools/{aiTool}/screenshots', [AiToolScreenshotController::class, 'store'])->middleware('throttle:10,1');
        Route::delete('/ai-tools/{aiTool}/screenshots/{screenshot}', [AiToolScreenshotController::class, 'destroy']);
        Route::get('/ai-tools/{aiTool}/reviews', [AiToolReviewController::class, 'index']);
        Route::post('/ai-tools/{aiTool}/reviews', [AiToolReviewController::class, 'store'])
            ->middleware('throttle:12,1');
        Route::delete('/ai-tools/{aiTool}/reviews/mine', [AiToolReviewController::class, 'destroy']);
        Route::put('/ai-tools/{aiTool}', [AiCatalogController::class, 'update']);
        Route::delete('/ai-tools/{aiTool}', [AiCatalogController::class, 'destroy']);

        Route::prefix('admin')->middleware(EnsureOwnerWithTwoFactor::class)->group(function (): void {
            Route::get('/tools', [AdminController::class, 'tools']);
            Route::post('/tools/{aiTool}/decision', [AdminController::class, 'decision']);
            Route::get('/activity', [AdminController::class, 'activity']);
            Route::get('/users', [AdminController::class, 'users']);
            Route::post('/users', [AdminController::class, 'storeUser'])->middleware('throttle:10,1');
        });
    });
});
