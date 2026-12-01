<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

final class AiToolScreenshot extends Model
{
    /** @var list<string> */
    protected $fillable = ['ai_tool_id', 'storage_path', 'original_name', 'mime_type'];

    public function tool(): BelongsTo
    {
        return $this->belongsTo(AiTool::class, 'ai_tool_id');
    }
}
