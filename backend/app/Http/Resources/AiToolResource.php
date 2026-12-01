<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

final class AiToolResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'summary' => $this->summary,
            'description' => $this->description,
            'usage_instructions' => $this->usage_instructions,
            'practical_examples' => $this->practical_examples,
            'website_url' => $this->website_url,
            'documentation_url' => $this->documentation_url,
            'difficulty' => $this->difficulty,
            'status' => $this->status,
            'rejection_reason' => $this->when(
                $request->user()?->isOwner() || $request->user()?->id === $this->created_by,
                $this->rejection_reason
            ),
            'created_by' => $this->created_by,
            'creator' => $this->whenLoaded('creator', fn (): array => [
                'id' => $this->creator->id,
                'name' => $this->creator->name,
            ]),
            'categories' => $this->whenLoaded('categories', fn () => $this->categories->map(
                fn ($category): array => ['id' => $category->id, 'name' => $category->name]
            )),
            'tags' => $this->whenLoaded('tags', fn () => $this->tags->map(
                fn ($tag): array => ['id' => $tag->id, 'name' => $tag->name]
            )),
            'screenshots' => $this->whenLoaded('screenshots', fn () => $this->screenshots->map(
                fn ($screenshot): array => [
                    'id' => $screenshot->id,
                    'name' => $screenshot->original_name,
                    'url' => '/backend/api/ai-tools/'.$this->id.'/screenshots/'.$screenshot->id,
                ]
            )),
            'audience_roles' => $this->whenLoaded('audienceRoles', fn () => $this->audienceRoles->map(
                fn ($role): array => ['id' => $role->id, 'code' => $role->code, 'label' => $role->label]
            )),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
