<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AiToolResource;
use App\Models\AiTool;
use App\Models\AuditLog;
use App\Models\User;
use App\Services\AuditService;
use App\Services\CatalogCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

final class AdminController extends Controller
{
    public function tools(Request $request, AiCatalogController $catalog): AnonymousResourceCollection
    {
        return $catalog->index($request);
    }

    public function decision(Request $request, AiTool $aiTool, AuditService $audit, CatalogCache $cache): JsonResponse
    {
        $data = $request->validate([
            'decision' => ['required', 'in:approved,rejected'],
            'reason' => ['required_if:decision,rejected', 'nullable', 'string', 'min:3', 'max:1000'],
        ]);
        if ($aiTool->status !== 'pending') {
            abort(409, 'Само чакащи предложения могат да бъдат разглеждани.');
        }

        DB::transaction(function () use ($request, $aiTool, $data, $audit): void {
            /** @var AiTool $locked */
            $locked = AiTool::query()->lockForUpdate()->findOrFail($aiTool->id);
            if ($locked->status !== 'pending') {
                abort(409, 'Това предложение вече е обработено.');
            }
            $locked->update([
                'status' => $data['decision'],
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
                'rejection_reason' => $data['decision'] === 'rejected' ? trim($data['reason']) : null,
            ]);
            $audit->record($request, 'tool.'.$data['decision'], $locked->id, [
                'name' => $locked->name,
                'previous_status' => 'pending',
                'new_status' => $data['decision'],
                'reason' => $data['decision'] === 'rejected' ? trim($data['reason']) : null,
            ]);
        });
        $cache->invalidate();
        return response()->json(['message' => 'Решението е записано.', 'status' => $data['decision']]);
    }

    public function activity(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'action' => ['nullable', 'string', 'max:80'],
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
            'ai_tool_id' => ['nullable', 'integer', 'min:1'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => array_filter(['nullable', 'date_format:Y-m-d', $request->filled('from') ? 'after_or_equal:from' : null]),
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $query = AuditLog::query()->with('user:id,name')->latest('id');
        if (! empty($filters['action'])) {
            $query->where('action', $filters['action']);
        }
        if (isset($filters['user_id'])) {
            $query->where('user_id', $filters['user_id']);
        }
        if (isset($filters['ai_tool_id'])) {
            $query->where('ai_tool_id', $filters['ai_tool_id']);
        }
        if (! empty($filters['from'])) {
            $query->whereDate('created_at', '>=', $filters['from']);
        }
        if (! empty($filters['to'])) {
            $query->whereDate('created_at', '<=', $filters['to']);
        }
        $page = $query->paginate($filters['per_page'] ?? 20);
        return response()->json([
            'data' => $page->items(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function users(): JsonResponse
    {
        return response()->json([
            'data' => User::query()->orderBy('name')->get(['id', 'name', 'email', 'role', 'created_at']),
        ]);
    }

    public function storeUser(Request $request, AuditService $audit): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'role' => ['required', Rule::in(['owner', 'backend', 'frontend', 'pm', 'qa', 'designer'])],
            'password' => ['required', 'confirmed', Password::min(12)->mixedCase()->numbers()->symbols()],
        ]);
        $user = DB::transaction(function () use ($data, $request, $audit): User {
            $user = User::query()->create([
                'name' => trim($data['name']),
                'email' => mb_strtolower(trim($data['email'])),
                'role' => $data['role'],
                'password' => $data['password'], // Hashed automatically by the User model.
            ]);
            $audit->record($request, 'user.created', null, [
                'target_user_id' => $user->id,
                'assigned_role' => $user->role,
            ]);
            return $user;
        });
        return response()->json([
            'message' => 'Потребителят е създаден. Предай временната парола по защитен канал.',
            'data' => $user->only(['id', 'name', 'email', 'role']),
        ], 201);
    }
}
