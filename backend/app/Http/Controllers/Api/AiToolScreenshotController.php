<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiTool;
use App\Models\AiToolScreenshot;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class AiToolScreenshotController extends Controller
{
    public function store(Request $request, AiTool $aiTool, AuditService $audit): JsonResponse
    {
        Gate::authorize('update', $aiTool);
        $request->validate([
            'screenshots' => ['required', 'array', 'min:1', 'max:4'],
            'screenshots.*' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);
        $uploadedFiles = $request->file('screenshots', []);
        abort_if($aiTool->screenshots()->count() + count($uploadedFiles) > 4, 422, 'Максимум 4 снимки за инструмент.');

        $created = [];
        foreach ($uploadedFiles as $file) {
            $path = $file->store('ai-tool-screenshots/'.$aiTool->id, 'local');
            try {
                $created[] = $aiTool->screenshots()->create([
                    'storage_path' => $path,
                    'original_name' => mb_substr($file->getClientOriginalName(), 0, 180),
                    'mime_type' => $file->getMimeType() ?? 'application/octet-stream',
                ]);
            } catch (\Throwable $exception) {
                Storage::disk('local')->delete($path);
                throw $exception;
            }
        }
        $audit->record($request, 'screenshot.uploaded', $aiTool->id, ['count' => count($created)]);
        return response()->json(['message' => 'Снимките са добавени.', 'count' => count($created)], 201);
    }

    public function show(AiTool $aiTool, AiToolScreenshot $screenshot): StreamedResponse
    {
        Gate::authorize('view', $aiTool);
        abort_unless($screenshot->ai_tool_id === $aiTool->id, 404);
        abort_unless(Storage::disk('local')->exists($screenshot->storage_path), 404);

        return Storage::disk('local')->response(
            $screenshot->storage_path,
            'screenshot-'.$screenshot->id,
            ['Content-Type' => $screenshot->mime_type, 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store'],
            'inline'
        );
    }

    public function destroy(Request $request, AiTool $aiTool, AiToolScreenshot $screenshot, AuditService $audit): JsonResponse
    {
        Gate::authorize('update', $aiTool);
        abort_unless($screenshot->ai_tool_id === $aiTool->id, 404);
        $path = $screenshot->storage_path;
        $screenshot->delete();
        Storage::disk('local')->delete($path);
        $audit->record($request, 'screenshot.deleted', $aiTool->id, ['screenshot_id' => $screenshot->id]);
        return response()->json(null, 204);
    }
}
