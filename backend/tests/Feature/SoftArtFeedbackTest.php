<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\AiAudienceRole;
use App\Models\AiCategory;
use App\Models\AiTag;
use App\Models\AiTool;
use App\Models\User;
use App\Services\TotpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

final class SoftArtFeedbackTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, mixed> */
    private function payload(): array
    {
        $category = AiCategory::query()->create(['name' => 'Research', 'slug' => 'research']);
        $role = AiAudienceRole::query()->create(['code' => 'qa', 'label' => 'QA']);

        return [
            'name' => 'Tool for Reviews',
            'summary' => 'Tool under test',
            'description' => 'Description',
            'usage_instructions' => 'Create a workspace then invite colleagues.',
            'practical_examples' => 'QA team creates a weekly bug summary.',
            'website_url' => 'https://example.com',
            'difficulty' => 'beginner',
            'category_ids' => [$category->id],
            'audience_role_ids' => [$role->id],
            'tags' => ['QA', 'Productivity'],
        ];
    }

    private function owner(): User
    {
        $owner = User::factory()->create(['role' => 'owner']);
        $owner->forceFill([
            'two_factor_secret' => app(TotpService::class)->generateSecret(),
            'two_factor_confirmed_at' => now(),
        ])->save();
        return $owner;
    }

    public function test_tags_usage_and_examples_are_saved_and_filterable(): void
    {
        $author = User::factory()->create(['role' => 'qa']);
        $payload = $this->payload();
        $this->actingAs($author)->postJson('/api/ai-tools', $payload)
            ->assertCreated()->assertJsonPath('data.usage_instructions', $payload['usage_instructions'])
            ->assertJsonPath('data.practical_examples', $payload['practical_examples']);
        $tool = AiTool::query()->firstOrFail();
        $this->assertDatabaseCount('ai_tags', 2);
        $this->assertDatabaseCount('ai_tag_ai_tool', 2);
        $tag = AiTag::query()->where('slug', 'qa')->firstOrFail();
        $this->actingAs($this->owner())->postJson('/api/admin/tools/'.$tool->id.'/decision', ['decision' => 'approved'])->assertOk();
        $this->actingAs($author)->getJson('/api/ai-tools?tag_id='.$tag->id)
            ->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/ai-tools?tag_id=999999')->assertUnprocessable();
    }

    public function test_author_sees_rejection_reason_and_can_resubmit_but_other_staff_cannot(): void
    {
        $author = User::factory()->create(['role' => 'frontend']);
        $payload = $this->payload();
        $tool = AiTool::query()->create([
            'created_by' => $author->id,
            'name' => 'Rejection sample', 'summary' => 'Example',
            'website_url' => 'https://example.com', 'difficulty' => 'beginner',
            'status' => 'pending',
        ]);
        $this->actingAs($this->owner())->postJson('/api/admin/tools/'.$tool->id.'/decision', [
            'decision' => 'rejected', 'reason' => 'Please provide a working example.',
        ])->assertOk();
        $this->actingAs($author)->getJson('/api/ai-tools/'.$tool->id)
            ->assertOk()->assertJsonPath('data.rejection_reason', 'Please provide a working example.');
        $this->actingAs(User::factory()->create(['role' => 'qa']))->getJson('/api/ai-tools/'.$tool->id)->assertForbidden();
        $this->putJson('/api/ai-tools/'.$tool->id, $payload)->assertForbidden();
        $this->actingAs($author)->putJson('/api/ai-tools/'.$tool->id, $payload)->assertOk()
            ->assertJsonPath('data.status', 'pending')->assertJsonPath('data.rejection_reason', null);
        $this->assertDatabaseHas('audit_logs', ['ai_tool_id' => $tool->id, 'action' => 'tool.resubmitted']);
    }

    public function test_screenshots_are_private_validated_and_owner_or_author_only_can_change_them(): void
    {
        Storage::fake('local');
        $author = User::factory()->create(['role' => 'qa']);
        $other = User::factory()->create(['role' => 'frontend']);
        $tool = AiTool::query()->create([
            'created_by' => $author->id, 'name' => 'Image sample',
            'summary' => 'Summary', 'website_url' => 'https://example.com',
            'difficulty' => 'beginner', 'status' => 'pending',
        ]);
        $url = '/api/ai-tools/'.$tool->id.'/screenshots';
        $this->actingAs($other)->post($url, [
            'screenshots' => [UploadedFile::fake()->image('demo.png')],
        ])->assertForbidden();
        $this->actingAs($author)->post($url, [
            'screenshots' => [UploadedFile::fake()->image('demo.png')],
        ])->assertCreated()->assertJsonPath('count', 1);
        $screenshot = $tool->screenshots()->firstOrFail();
        Storage::disk('local')->assertExists($screenshot->storage_path);
        $this->actingAs($other)->get($url.'/'.$screenshot->id)->assertForbidden();
        $this->actingAs($author)->get($url.'/'.$screenshot->id)->assertOk();
        $this->deleteJson($url.'/'.$screenshot->id)->assertNoContent();
        Storage::disk('local')->assertMissing($screenshot->storage_path);
    }

    public function test_owner_can_create_users_and_filter_audit_log(): void
    {
        $owner = $this->owner();
        $this->actingAs($owner)->postJson('/api/admin/users', [
            'name' => 'New QA User', 'email' => 'new.qa@example.test',
            'role' => 'qa', 'password' => 'StrongSecret123!', 'password_confirmation' => 'StrongSecret123!',
        ])->assertCreated()->assertJsonPath('data.role', 'qa')->assertJsonMissing(['password' => 'StrongSecret123!']);
        $created = User::query()->where('email', 'new.qa@example.test')->firstOrFail();
        $this->assertTrue(Hash::check('StrongSecret123!', $created->password));
        $this->getJson('/api/admin/activity?action=user.created&user_id='.$owner->id)
            ->assertOk()->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.action', 'user.created');
        $this->getJson('/api/admin/activity?action=tool.deleted')->assertJsonPath('meta.total', 0);
        $this->actingAs($created)->postJson('/api/admin/users', [
            'name' => 'Blocked', 'email' => 'blocked@example.test', 'role' => 'owner',
            'password' => 'StrongSecret123!', 'password_confirmation' => 'StrongSecret123!',
        ])->assertForbidden();
    }

    public function test_failed_login_and_denied_admin_access_are_audited(): void
    {
        $user = User::factory()->create(['role' => 'frontend', 'email' => 'sample@example.test']);
        $this->postJson('/api/login', ['email' => 'sample@example.test', 'password' => 'not-the-password'])
            ->assertUnprocessable();
        $this->assertDatabaseHas('audit_logs', ['action' => 'auth.login_failed']);
        $this->actingAs($user)->getJson('/api/admin/activity')->assertForbidden();
        $this->assertDatabaseHas('audit_logs', ['action' => 'access.admin_denied', 'user_id' => $user->id]);
    }
}
