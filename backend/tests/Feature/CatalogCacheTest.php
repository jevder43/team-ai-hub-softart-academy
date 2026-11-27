<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\AiCategory;
use App\Models\AiTool;
use App\Models\User;
use App\Services\CatalogCache;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class CatalogCacheTest extends TestCase
{
    use RefreshDatabase;

    public function test_categories_are_cached_and_can_be_invalidated(): void
    {
        $cache = app(CatalogCache::class);
        $cache->invalidate();
        AiCategory::query()->create(['name' => 'Research', 'slug' => 'research']);
        $this->assertCount(1, $cache->options()['categories']);

        AiCategory::query()->create(['name' => 'Design', 'slug' => 'design']);
        $this->assertCount(1, $cache->options()['categories']);
        $cache->invalidate();
        $this->assertCount(2, $cache->options()['categories']);
    }

    public function test_approved_count_cache_updates_after_invalidation(): void
    {
        $cache = app(CatalogCache::class);
        $cache->invalidate();
        $creator = User::factory()->create(['role' => 'backend']);
        $tool = AiTool::query()->create([
            'created_by' => $creator->id, 'name' => 'Test tool',
            'summary' => 'Tool for cache testing',
            'website_url' => 'https://example.com',
            'difficulty' => 'beginner', 'status' => 'pending',
        ]);
        $this->assertSame(0, $cache->approvedCount());
        $tool->update(['status' => 'approved']);
        $this->assertSame(0, $cache->approvedCount());
        $cache->invalidate();
        $this->assertSame(1, $cache->approvedCount());
    }
}
