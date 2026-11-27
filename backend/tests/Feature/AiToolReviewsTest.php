<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\AiTool;
use App\Models\AiToolReview;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class AiToolReviewsTest extends TestCase
{
    use RefreshDatabase;

    private function tool(string $status = 'approved'): AiTool
    {
        $creator = User::factory()->create(['role' => 'backend']);

        return AiTool::query()->create([
            'created_by' => $creator->id,
            'name' => 'Example AI',
            'summary' => 'Test tool',
            'website_url' => 'https://example.com',
            'difficulty' => 'beginner',
            'status' => $status,
        ]);
    }

    public function test_guest_cannot_read_or_submit_reviews(): void
    {
        $tool = $this->tool();
        $this->getJson("/api/ai-tools/{$tool->id}/reviews")->assertUnauthorized();
        $this->postJson("/api/ai-tools/{$tool->id}/reviews", ['rating' => 5])->assertUnauthorized();
    }

    public function test_user_can_rate_approved_tool_and_update_their_own_review(): void
    {
        $tool = $this->tool();
        $user = User::factory()->create(['role' => 'frontend']);
        $url = "/api/ai-tools/{$tool->id}/reviews";

        $this->actingAs($user)->postJson($url, ['rating' => 5, 'comment' => 'Много полезен'])
            ->assertCreated()->assertJsonPath('data.rating', 5);
        $this->getJson($url)->assertOk()->assertJsonPath('summary.count', 1)
            ->assertJsonPath('summary.average', 5)->assertJsonPath('mine.comment', 'Много полезен');
        $this->postJson($url, ['rating' => 3, 'comment' => 'Актуализиран отзив'])
            ->assertOk()->assertJsonPath('data.rating', 3);
        $this->assertDatabaseCount('ai_tool_reviews', 1);
        $this->getJson($url)->assertJsonPath('summary.average', 3);
        $this->assertDatabaseHas('audit_logs', ['action' => 'review.saved', 'ai_tool_id' => $tool->id]);
    }

    public function test_invalid_rating_is_rejected(): void
    {
        $tool = $this->tool();
        $user = User::factory()->create(['role' => 'qa']);
        $url = "/api/ai-tools/{$tool->id}/reviews";

        $this->actingAs($user)->postJson($url, ['rating' => 0])->assertUnprocessable();
        $this->postJson($url, ['rating' => 6])->assertUnprocessable();
        $this->postJson($url, ['rating' => 5, 'comment' => str_repeat('x', 2001)])
            ->assertUnprocessable();
        $this->assertDatabaseCount('ai_tool_reviews', 0);
    }

    public function test_pending_tool_cannot_be_reviewed(): void
    {
        $tool = $this->tool('pending');
        $author = User::query()->findOrFail($tool->created_by);
        $this->actingAs($author)->postJson("/api/ai-tools/{$tool->id}/reviews", ['rating' => 5])
            ->assertForbidden();
    }

    public function test_user_can_delete_only_their_own_review(): void
    {
        $tool = $this->tool();
        $reviewer = User::factory()->create(['role' => 'qa']);
        $other = User::factory()->create(['role' => 'pm']);
        $review = AiToolReview::query()->create([
            'ai_tool_id' => $tool->id, 'user_id' => $reviewer->id,
            'rating' => 4, 'comment' => 'Добър инструмент',
        ]);
        $url = "/api/ai-tools/{$tool->id}/reviews/mine";
        $this->actingAs($other)->deleteJson($url)->assertNotFound();
        $this->assertDatabaseHas('ai_tool_reviews', ['id' => $review->id]);
        $this->actingAs($reviewer)->deleteJson($url)->assertNoContent();
        $this->assertDatabaseCount('ai_tool_reviews', 0);
        $this->assertDatabaseHas('audit_logs', ['action' => 'review.deleted', 'ai_tool_id' => $tool->id]);
    }
}
