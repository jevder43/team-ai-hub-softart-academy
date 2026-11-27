<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

final class AiCategory extends Model
{
    protected $fillable = ['name', 'slug'];

    public function tools(): BelongsToMany
    {
        return $this->belongsToMany(AiTool::class, 'ai_category_ai_tool');
    }
}
