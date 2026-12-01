<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

final class AiTool extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'created_by', 'name', 'summary', 'description', 'website_url',
        'documentation_url', 'difficulty', 'usage_instructions', 'practical_examples', 'status', 'reviewed_by',
        'reviewed_at', 'rejection_reason',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['reviewed_at' => 'datetime'];
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function categories(): BelongsToMany
    {
        return $this->belongsToMany(AiCategory::class, 'ai_category_ai_tool');
    }

    public function audienceRoles(): BelongsToMany
    {
        return $this->belongsToMany(AiAudienceRole::class, 'ai_audience_role_ai_tool');
    }

    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(AiTag::class, 'ai_tag_ai_tool');
    }

    public function screenshots(): HasMany
    {
        return $this->hasMany(AiToolScreenshot::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(AiToolReview::class);
    }
}
