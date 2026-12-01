<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\AiTag;
use App\Models\AiTool;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class ToolTags
{
    /** @param list<string> $names */
    public function sync(AiTool $tool, array $names): void
    {
        $ids = [];
        foreach ($names as $raw) {
            $name = trim(preg_replace('/\s+/u', ' ', $raw) ?? $raw);
            if ($name === '') {
                continue;
            }
            $slug = Str::slug($name);
            if ($slug === '') {
                throw ValidationException::withMessages(['tags' => ['Невалиден таг.']]);
            }
            $tag = AiTag::query()->firstOrCreate(['slug' => $slug], ['name' => $name]);
            $ids[$tag->id] = $tag->id;
        }
        $tool->tags()->sync(array_values($ids));
    }
}
