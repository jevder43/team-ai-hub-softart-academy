<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class SaveAiToolRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'summary' => ['required', 'string', 'max:500'],
            'description' => ['nullable', 'string', 'max:10000'],
            'website_url' => ['required', 'url:http,https', 'max:2048'],
            'documentation_url' => ['nullable', 'url:http,https', 'max:2048'],
            'difficulty' => ['required', Rule::in(['beginner', 'intermediate', 'advanced'])],
            'category_ids' => ['required', 'array', 'min:1', 'max:20'],
            'category_ids.*' => ['required', 'integer', 'distinct', 'exists:ai_categories,id'],
            'audience_role_ids' => ['required', 'array', 'min:1', 'max:20'],
            'audience_role_ids.*' => ['required', 'integer', 'distinct', 'exists:ai_audience_roles,id'],
        ];
    }
}
