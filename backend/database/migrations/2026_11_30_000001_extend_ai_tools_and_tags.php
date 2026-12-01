<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ai_tools', function (Blueprint $table): void {
            $table->text('usage_instructions')->nullable();
            $table->text('practical_examples')->nullable();
        });

        Schema::create('ai_tags', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 50);
            $table->string('slug', 70)->unique();
            $table->timestamps();
        });

        Schema::create('ai_tag_ai_tool', function (Blueprint $table): void {
            $table->foreignId('ai_tool_id')->constrained('ai_tools')->cascadeOnDelete();
            $table->foreignId('ai_tag_id')->constrained('ai_tags')->cascadeOnDelete();
            $table->primary(['ai_tool_id', 'ai_tag_id']);
        });

        Schema::create('ai_tool_screenshots', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('ai_tool_id')->constrained('ai_tools')->cascadeOnDelete();
            $table->string('storage_path', 255);
            $table->string('original_name', 180);
            $table->string('mime_type', 80);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_tool_screenshots');
        Schema::dropIfExists('ai_tag_ai_tool');
        Schema::dropIfExists('ai_tags');
        Schema::table('ai_tools', function (Blueprint $table): void {
            $table->dropColumn(['usage_instructions', 'practical_examples']);
        });
    }
};
