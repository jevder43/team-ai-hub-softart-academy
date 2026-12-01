<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveAiToolRequest;
use App\Http\Resources\AiToolResource;
use App\Models\AiTool;
use App\Services\ToolTags;
use Illuminate\Support\Facades\Storage;
use App\Services\AuditService;
use App\Services\CatalogCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

final class AiCatalogController extends Controller
{
    public function options(CatalogCache $cache): JsonResponse
    {
        return response()->json($cache->options());
    }

    public function dashboard(Request $request, CatalogCache $cache): JsonResponse
    {
        return response()->json([
            'approved_count' => $cache->approvedCount(),
            'my_submissions' => AiTool::query()->where('created_by', $request->user()->id)->count(),
            'pending_count' => $request->user()->isOwner()
                ? AiTool::query()->where('status', 'pending')->count()
                : null,
        ]);
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', AiTool::class);
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
            'category_id' => ['nullable', 'integer', 'exists:ai_categories,id'],
            'role_id' => ['nullable', 'integer', 'exists:ai_audience_roles,id'],
            'status' => ['nullable', 'in:approved,pending,rejected'],
            'tag_id' => ['nullable', 'integer', 'exists:ai_tags,id'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = AiTool::query()->with(['categories', 'audienceRoles', 'creator:id,name', 'tags', 'screenshots']);
        if (! ($request->user()->isOwner() && $request->user()->hasTwoFactor())) {
            $query->where(function (Builder $builder) use ($request): void {
                $builder->where('status', 'approved')->orWhere('created_by', $request->user()->id);
            });
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['search'])) {
            $term = addcslashes($filters['search'], '%_\\');
            $query->where(function (Builder $builder) use ($term): void {
                $builder->where('name', 'like', "%{$term}%")->orWhere('summary', 'like', "%{$term}%");
            });
        }
        if (isset($filters['category_id'])) {
            $query->whereHas('categories', fn (Builder $builder) => $builder->whereKey($filters['category_id']));
        }
        if (isset($filters['tag_id'])) {
            $query->whereHas('tags', fn (Builder $builder) => $builder->whereKey($filters['tag_id']));
        }
        if (isset($filters['role_id'])) {
            $query->whereHas('audienceRoles', fn (Builder $builder) => $builder->whereKey($filters['role_id']));
        }

        return AiToolResource::collection($query->latest()->paginate($filters['per_page'] ?? 12));
    }

    public function show(AiTool $aiTool): AiToolResource
    {
        Gate::authorize('view', $aiTool);
        return new AiToolResource($aiTool->load(['categories', 'audienceRoles', 'creator:id,name', 'tags', 'screenshots']));
    }

    public function store(SaveAiToolRequest $request, AuditService $audit, CatalogCache $cache, ToolTags $tags): JsonResponse
    {
        Gate::authorize('create', AiTool::class);
        $data = $request->validated();
        $tool = DB::transaction(function () use ($request, $data, $audit, $tags): AiTool {
            $tool = AiTool::query()->create([
                ...$this->properties($data),
                'created_by' => $request->user()->id,
                'status' => 'pending',
            ]);
            $tool->categories()->sync($data['category_ids']);
            $tool->audienceRoles()->sync($data['audience_role_ids']);
            $tags->sync($tool, $data['tags'] ?? []);
            $audit->record($request, 'tool.created', $tool->id, ['name' => $tool->name]);
            return $tool;
        });
        $cache->invalidate();
        return (new AiToolResource($tool->load(['categories', 'audienceRoles', 'creator:id,name', 'tags', 'screenshots'])))
            ->response()->setStatusCode(201);
    }

    public function update(SaveAiToolRequest $request, AiTool $aiTool, AuditService $audit, CatalogCache $cache, ToolTags $tags): AiToolResource
    {
        Gate::authorize('update', $aiTool);
        $data = $request->validated();
        $previousStatus = $aiTool->status;
        DB::transaction(function () use ($request, $aiTool, $data, $audit, $tags, $previousStatus): void {
            $aiTool->update([
                ...$this->properties($data),
                'status' => 'pending',
                'reviewed_by' => null,
                'reviewed_at' => null,
                'rejection_reason' => null,
            ]);
            $aiTool->categories()->sync($data['category_ids']);
            $aiTool->audienceRoles()->sync($data['audience_role_ids']);
            $tags->sync($aiTool, $data['tags'] ?? []);
            $audit->record(
                $request,
                $previousStatus === 'rejected' ? 'tool.resubmitted' : 'tool.updated',
                $aiTool->id,
                ['name' => $aiTool->name, 'previous_status' => $previousStatus, 'new_status' => 'pending']
            );
        });
        $cache->invalidate();
        return new AiToolResource($aiTool->refresh()->load(['categories', 'audienceRoles', 'creator:id,name', 'tags', 'screenshots']));
    }

    public function destroy(Request $request, AiTool $aiTool, AuditService $audit, CatalogCache $cache): JsonResponse
    {
        Gate::authorize('delete', $aiTool);
        $paths = $aiTool->screenshots()->pluck('storage_path')->all();
        DB::transaction(function () use ($request, $aiTool, $audit): void {
            $audit->record($request, 'tool.deleted', $aiTool->id, ['name' => $aiTool->name]);
            $aiTool->delete();
        });
        Storage::disk('local')->delete($paths);
        $cache->invalidate();
        return response()->json(null, 204);
    }

    /** @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    private function properties(array $data): array
    {
        return [
            'name' => $data['name'],
            'summary' => $data['summary'],
            'description' => $data['description'] ?? null,
            'usage_instructions' => $data['usage_instructions'] ?? null,
            'practical_examples' => $data['practical_examples'] ?? null,
            'website_url' => $data['website_url'],
            'documentation_url' => $data['documentation_url'] ?? null,
            'difficulty' => $data['difficulty'],
        ];
    }
}
