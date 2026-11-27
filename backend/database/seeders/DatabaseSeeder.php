<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\AiAudienceRole;
use App\Models\AiCategory;
use App\Models\AiTool;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

final class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (! App::environment(['local', 'testing'])) {
            $this->command?->warn('Demo seeders run only in local/testing environments.');
            return;
        }

        $demoPassword = env('DEMO_PASSWORD', 'DemoOnly123!');
        $people = [
            ['Иван Иванов', 'ivan@admin.local', 'owner'],
            ['Петър Георгиев', 'petar@backend.local', 'backend'],
            ['Елена Петрова', 'elena@frontend.local', 'frontend'],
            ['Мария Николова', 'maria@pm.local', 'pm'],
            ['Георги Димитров', 'georgi@qa.local', 'qa'],
            ['Десислава Тодорова', 'desislava@designer.local', 'designer'],
        ];
        foreach ($people as [$name, $email, $role]) {
            User::query()->firstOrCreate(['email' => $email], [
                'name' => $name,
                'role' => $role,
                'password' => Hash::make($demoPassword),
            ]);
        }

        foreach (['Code Generation', 'Research', 'Design', 'Testing', 'Automation'] as $name) {
            AiCategory::query()->firstOrCreate(['slug' => Str::slug($name)], ['name' => $name]);
        }
        foreach ([
            'owner' => 'Owner', 'backend' => 'Backend Developer',
            'frontend' => 'Frontend Developer', 'pm' => 'Product Manager',
            'qa' => 'QA Engineer', 'designer' => 'Designer',
        ] as $code => $label) {
            AiAudienceRole::query()->firstOrCreate(['code' => $code], ['label' => $label]);
        }

        if (! AiTool::query()->exists()) {
            $tool = AiTool::query()->create([
                'created_by' => User::query()->where('role', 'owner')->value('id'),
                'name' => 'ChatGPT',
                'summary' => 'Асистент за текст, код, анализ и изследвания.',
                'description' => 'Примерен запис за демонстрация на каталога.',
                'website_url' => 'https://chatgpt.com',
                'documentation_url' => 'https://platform.openai.com/docs',
                'difficulty' => 'beginner',
                'status' => 'approved',
            ]);
            $tool->categories()->sync(AiCategory::query()->where('slug', 'code-generation')->pluck('id'));
            $tool->audienceRoles()->sync(AiAudienceRole::query()->pluck('id'));
        }
    }
}
