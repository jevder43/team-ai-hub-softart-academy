<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiCategory;
use App\Services\AuditService;
use App\Services\CatalogCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class AiCategoryController extends Controller
{
    public function store(Request $request, AuditService $audit, CatalogCache $cache): JsonResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:80', 'unique:ai_categories,name']]);
        $name = trim($data['name']);
        $slug = Str::slug($name);
        if ($slug === '' || AiCategory::query()->where('slug', $slug)->exists()) {
            throw ValidationException::withMessages(['name' => ['Категорията вече съществува или името е невалидно.']]);
        }
        $category = AiCategory::query()->create(['name' => $name, 'slug' => $slug]);
        $audit->record($request, 'category.created', null, ['name' => $name]);
        $cache->invalidate();
        return response()->json(['id' => $category->id, 'name' => $category->name], 201);
    }
}
