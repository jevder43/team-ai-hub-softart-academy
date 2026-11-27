<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AuditService;
use App\Services\TotpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

final class TwoFactorController extends Controller
{
    public function setup(Request $request, TotpService $totp): JsonResponse
    {
        if ($request->user()->hasTwoFactor()) {
            abort(409, 'Двуфакторната защита вече е активирана.');
        }

        $secret = $totp->generateSecret();
        $request->session()->put('two_factor_setup_secret', $secret);
        $request->session()->put('two_factor_setup_at', time());

        return response()->json([
            'secret' => $secret,
            'otpauth_uri' => $totp->provisioningUri($request->user()->email, $secret),
        ])->header('Cache-Control', 'no-store');
    }

    public function confirm(Request $request, TotpService $totp, AuditService $audit): JsonResponse
    {
        $data = $request->validate(['code' => ['required', 'digits:6']]);
        $secret = $request->session()->get('two_factor_setup_secret');
        $issuedAt = (int) $request->session()->get('two_factor_setup_at', 0);
        if (! $secret || time() - $issuedAt > 600) {
            abort(422, 'Генерирай нов секретен ключ за настройката.');
        }

        $step = $totp->matchingStep((string) $secret, $data['code']);
        if ($step === null) {
            throw ValidationException::withMessages(['code' => ['Невалиден код от приложението.']]);
        }

        $recovery = $totp->generateRecoveryCodes();
        $request->user()->forceFill([
            'two_factor_secret' => $secret,
            'two_factor_confirmed_at' => now(),
            'two_factor_last_used_step' => $step,
            'two_factor_recovery_codes' => $recovery['hashes'],
        ])->save();
        $request->session()->forget(['two_factor_setup_secret', 'two_factor_setup_at']);
        $audit->record($request, 'security.2fa_enabled');

        return response()->json([
            'message' => 'Двуфакторната защита е активирана.',
            'recovery_codes' => $recovery['plain'],
        ])->header('Cache-Control', 'no-store');
    }

    public function disable(Request $request, TotpService $totp, AuditService $audit): JsonResponse
    {
        $data = $request->validate([
            'password' => ['required', 'string'],
            'code' => ['required', 'string', 'min:6', 'max:32'],
        ]);
        $user = $request->user();
        if (! Hash::check($data['password'], $user->password) || ! $totp->consume($user, $data['code'])) {
            throw ValidationException::withMessages(['code' => ['Невалидна парола или код.']]);
        }

        $user->forceFill([
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
            'two_factor_last_used_step' => null,
        ])->save();
        $audit->record($request, 'security.2fa_disabled');

        return response()->json(['message' => 'Двуфакторната защита е изключена.']);
    }
}
