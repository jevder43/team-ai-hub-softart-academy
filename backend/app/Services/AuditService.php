<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\AuditLog;
use Illuminate\Http\Request;

final class AuditService
{
    /** @param array<string, mixed> $metadata */
    public function record(Request $request, string $action, ?int $toolId = null, array $metadata = []): void
    {
        AuditLog::query()->create([
            'user_id' => $request->user()?->id,
            'ai_tool_id' => $toolId,
            'action' => $action,
            'metadata' => $metadata,
            'ip_address' => $request->ip(),
            'created_at' => now(),
        ]);
    }
}
