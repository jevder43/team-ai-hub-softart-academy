<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AiToolResource;
use App\Models\AiTool;
use App\Models\AuditLog;
use App\Services\AuditService;
use App\Services\CatalogCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

final class AdminController extends Controller
{
    public function tools(Request $request, AiCatalogController $catalog): AnonymousResourceCollection
    {
        // AiCatalogController already applies validated status/category/role/search filters.
        return $catalog->index($request);
    }

    public function decision(Request $request, AiTool $aiTool, AuditService $audit, CatalogCache $cache): JsonResponse
    {
        $data = $request->validate([
            'decision' => ['required', 'in:approved,rejected'],
            'reason' => ['required_if:decision,rejected', 'nullable', 'string', 'max:1000'],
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
                'rejection_reason' => $data['decision'] === 'rejected' ? $data['reason'] : null,
            ]);
            $audit->record($request, 'tool.'.$data['decision'], $locked->id, ['name' => $locked->name]);
        });
        $cache->invalidate();
        return response()->json(['message' => 'Решението е записано.', 'status' => $data['decision']]);
    }

    public function activity(Request $request): JsonResponse
    {
        $logs = AuditLog::query()->with('user:id,name')->latest('id')->paginate(30);
        return response()->json($logs);
    }
}
