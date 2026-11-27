<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\AiAudienceRole;
use App\Models\AiCategory;
use App\Models\AiTool;
use App\Models\User;
use App\Services\TotpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class TeamAiHubTest extends TestCase
{
    use RefreshDatabase;

    public function test_anonymous_users_cannot_access_catalog_or_admin(): void
    {
        $this->getJson('/api/ai-tools')->assertUnauthorized();
        $this->getJson('/api/admin/tools')->assertUnauthorized();
    }

    public function test_login_and_role_is_returned_by_me(): void
    {
        User::factory()->create(['email' => 'qa@example.test', 'role' => 'qa', 'password' => 'MyTestPass!']);
        $this->postJson('/api/login', ['email' => 'qa@example.test', 'password' => 'MyTestPass!'])
            ->assertOk()->assertJsonPath('user.role', 'qa');
        $this->getJson('/api/me')->assertOk()->assertJsonPath('role', 'qa');
    }

    public function test_new_tools_are_pending_and_hidden_from_other_non_owners(): void
    {
        $author = User::factory()->create(['role' => 'frontend']);
        $viewer = User::factory()->create(['role' => 'qa']);
        $category = AiCategory::query()->create(['name' => 'Development', 'slug' => 'development']);
        $role = AiAudienceRole::query()->create(['code' => 'frontend', 'label' => 'Frontend']);
        $payload = [
            'name' => 'Sample Tool',
            'summary' => 'Internal sample',
            'website_url' => 'https://example.com',
            'difficulty' => 'beginner',
            'category_ids' => [$category->id],
            'audience_role_ids' => [$role->id],
        ];
        $this->actingAs($author)->postJson('/api/ai-tools', $payload)
            ->assertCreated()->assertJsonPath('data.status', 'pending');
        $toolId = AiTool::query()->firstOrFail()->id;
        $this->actingAs($viewer)->getJson('/api/ai-tools')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/ai-tools/'.$toolId)->assertForbidden();
    }

    public function test_owner_must_activate_2fa_before_using_admin_panel(): void
    {
        $owner = User::factory()->create(['role' => 'owner']);
        $this->actingAs($owner)->getJson('/api/admin/tools')->assertForbidden();
        $secret = app(TotpService::class)->generateSecret();
        $owner->forceFill(['two_factor_secret' => $secret, 'two_factor_confirmed_at' => now()])->save();
        $this->getJson('/api/admin/tools')->assertOk();
    }

    public function test_2fa_setup_returns_recovery_codes_and_challenge_is_required_after_login(): void
    {
        $owner = User::factory()->create(['role' => 'owner', 'email' => 'owner@example.test', 'password' => 'SafeTestPassword!']);
        $setup = $this->actingAs($owner)->postJson('/api/two-factor/setup')->assertOk()->json();
        $code = app(TotpService::class)->codeAt($setup['secret'], intdiv(time(), 30));
        $confirmed = $this->postJson('/api/two-factor/confirm', ['code' => $code])
            ->assertOk()->assertJsonCount(8, 'recovery_codes')->json();
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', ['email' => 'owner@example.test', 'password' => 'SafeTestPassword!'])
            ->assertStatus(202)->assertJsonPath('requires_two_factor', true);
        $this->getJson('/api/me')->assertUnauthorized();
        $this->postJson('/api/two-factor/challenge', ['code' => $code])->assertUnprocessable();
        $this->postJson('/api/two-factor/challenge', ['code' => $confirmed['recovery_codes'][0]])
            ->assertOk()->assertJsonPath('user.role', 'owner');
        $this->getJson('/api/me')->assertOk();
    }

    public function test_owner_can_approve_pending_tool_and_audit_is_created(): void
    {
        $owner = User::factory()->create(['role' => 'owner']);
        $owner->forceFill([
            'two_factor_secret' => app(TotpService::class)->generateSecret(),
            'two_factor_confirmed_at' => now(),
        ])->save();
        $author = User::factory()->create(['role' => 'backend']);
        $tool = AiTool::query()->create([
            'created_by' => $author->id,
            'name' => 'New tool', 'summary' => 'Review sample',
            'website_url' => 'https://example.com',
            'difficulty' => 'beginner', 'status' => 'pending',
        ]);
        $this->actingAs($owner)->postJson('/api/admin/tools/'.$tool->id.'/decision', ['decision' => 'approved'])
            ->assertOk()->assertJsonPath('status', 'approved');
        $this->assertDatabaseHas('ai_tools', ['id' => $tool->id, 'status' => 'approved']);
        $this->assertDatabaseHas('audit_logs', ['ai_tool_id' => $tool->id, 'action' => 'tool.approved']);
    }
}
