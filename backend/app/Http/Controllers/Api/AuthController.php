<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditService;
use App\Services\TotpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

final class AuthController extends Controller
{
    public function csrf(Request $request): JsonResponse
    {
        return response()->json(['token' => csrf_token()])->header('Cache-Control', 'no-store');
    }

    public function login(Request $request, AuditService $audit): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string'],
        ]);

        $user = User::query()->where('email', $data['email'])->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            $audit->record($request, 'auth.login_failed', null, [
                'email_hash' => hash('sha256', mb_strtolower(trim($data['email']))),
            ]);
            throw ValidationException::withMessages(['email' => ['Невалиден имейл или парола.']]);
        }

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        if ($user->hasTwoFactor()) {
            $request->session()->put('pending_two_factor_user', $user->id);
            $request->session()->put('pending_two_factor_at', time());
            return response()->json(['requires_two_factor' => true], 202);
        }

        Auth::login($user);
        $request->session()->regenerate();
        $audit->record($request, 'auth.login');

        return response()->json(['requires_two_factor' => false, 'user' => $this->toPublicUser($user)]);
    }

    public function challenge(Request $request, TotpService $totp, AuditService $audit): JsonResponse
    {
        $data = $request->validate(['code' => ['required', 'string', 'min:6', 'max:32']]);
        $id = $request->session()->get('pending_two_factor_user');
        $started = (int) $request->session()->get('pending_two_factor_at', 0);
        if (! $id || time() - $started > 300) {
            $request->session()->forget(['pending_two_factor_user', 'pending_two_factor_at']);
            abort(401, 'Сесията за двуфакторна проверка е изтекла.');
        }

        $user = User::query()->find($id);
        if (! $user || ! $totp->consume($user, $data['code'])) {
            $audit->record($request, 'auth.2fa_failed', null, ['pending_user_id' => $id]);
            throw ValidationException::withMessages(['code' => ['Невалиден или вече използван код.']]);
        }

        $request->session()->forget(['pending_two_factor_user', 'pending_two_factor_at']);
        Auth::login($user);
        $request->session()->regenerate();
        $audit->record($request, 'auth.login_2fa');

        return response()->json(['user' => $this->toPublicUser($user->refresh())]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($this->toPublicUser($request->user()));
    }

    public function logout(Request $request, AuditService $audit): JsonResponse
    {
        if ($request->user()) {
            $audit->record($request, 'auth.logout');
        }
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Излязохте от профила си.']);
    }

    /** @return array<string, mixed> */
    public function toPublicUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'two_factor_enabled' => $user->hasTwoFactor(),
        ];
    }
}
