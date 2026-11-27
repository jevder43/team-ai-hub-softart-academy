<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

final class AiAudienceRole extends Model
{
    protected $fillable = ['code', 'label'];

    public function tools(): BelongsToMany
    {
        return $this->belongsToMany(AiTool::class, 'ai_audience_role_ai_tool');
    }
}
