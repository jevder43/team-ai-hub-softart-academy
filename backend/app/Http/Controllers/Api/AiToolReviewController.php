<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiTool;
use App\Models\AiToolReview;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

final class AiToolReviewController extends Controller
{
    public function index(Request $request, AiTool $aiTool): JsonResponse
    {
        $this->authorizeApprovedTool($aiTool);

        $reviews = $aiTool->reviews()
            ->with('user:id,name')
            ->latest('id')
            ->paginate(10);

        $mine = $aiTool->reviews()
            ->where('user_id', $request->user()->id)
            ->first();

        $average = $aiTool->reviews()->avg('rating');

        return response()->json([
            'summary' => [
                'average' => $average === null ? null : round((float) $average, 1),
                'count' => $reviews->total(),
            ],
            'mine' => $mine === null ? null : $this->formatReview($mine, $request->user()->name),
            'data' => $reviews->getCollection()->map(
                fn (AiToolReview $review): array => $this->formatReview($review, $review->user->name)
            )->values()->all(),
            'meta' => [
                'current_page' => $reviews->currentPage(),
                'last_page' => $reviews->lastPage(),
                'total' => $reviews->total(),
            ],
        ]);
    }

    public function store(Request $request, AiTool $aiTool, AuditService $audit): JsonResponse
    {
        $this->authorizeApprovedTool($aiTool);
        $data = $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:2000'],
        ]);

        $review = DB::transaction(function () use ($request, $aiTool, $data, $audit): AiToolReview {
            $review = AiToolReview::query()->updateOrCreate(
                ['ai_tool_id' => $aiTool->id, 'user_id' => $request->user()->id],
                ['rating' => $data['rating'], 'comment' => $data['comment'] ?? null]
            );
            $audit->record($request, 'review.saved', $aiTool->id, ['review_id' => $review->id]);

            return $review;
        });

        return response()->json([
            'message' => 'Оценката е записана.',
            'data' => $this->formatReview($review, $request->user()->name),
        ], $review->wasRecentlyCreated ? 201 : 200);
    }

    public function destroy(Request $request, AiTool $aiTool, AuditService $audit): JsonResponse
    {
        $this->authorizeApprovedTool($aiTool);
        $review = $aiTool->reviews()->where('user_id', $request->user()->id)->firstOrFail();

        DB::transaction(function () use ($request, $review, $aiTool, $audit): void {
            $audit->record($request, 'review.deleted', $aiTool->id, ['review_id' => $review->id]);
            $review->delete();
        });

        return response()->json(null, 204);
    }

    private function authorizeApprovedTool(AiTool $aiTool): void
    {
        Gate::authorize('view', $aiTool);
        abort_unless($aiTool->status === 'approved', 403, 'Оценки се публикуват само за одобрени инструменти.');
    }

    /** @return array<string, mixed> */
    private function formatReview(AiToolReview $review, string $author): array
    {
        return [
            'id' => $review->id,
            'rating' => $review->rating,
            'comment' => $review->comment,
            'user_id' => $review->user_id,
            'author' => $author,
            'created_at' => $review->created_at?->toIso8601String(),
        ];
    }
}
