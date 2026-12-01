<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\AiAudienceRole;
use App\Models\AiCategory;
use App\Models\AiTool;
use App\Models\AiTag;
use Illuminate\Support\Facades\Cache;

final class CatalogCache
{
    /** @return array<string, mixed> */
    public function options(): array
    {
        return Cache::remember('team-ai-hub:catalog:options', 300, fn (): array => [
            'categories' => AiCategory::query()->orderBy('name')->get(['id', 'name'])->toArray(),
            'tags' => AiTag::query()->orderBy('name')->get(['id', 'name'])->toArray(),
            'audience_roles' => AiAudienceRole::query()->orderBy('label')->get(['id', 'code', 'label'])->toArray(),
        ]);
    }

    public function approvedCount(): int
    {
        return (int) Cache::remember(
            'team-ai-hub:catalog:approved-count',
            120,
            fn (): int => AiTool::query()->where('status', 'approved')->count()
        );
    }

    public function invalidate(): void
    {
        Cache::forget('team-ai-hub:catalog:options');
        Cache::forget('team-ai-hub:catalog:approved-count');
    }
}
