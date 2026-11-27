<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ai_categories', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 80)->unique();
            $table->string('slug', 120)->unique();
            $table->timestamps();
        });

        Schema::create('ai_audience_roles', function (Blueprint $table): void {
            $table->id();
            $table->string('code', 40)->unique();
            $table->string('label', 100);
            $table->timestamps();
        });

        Schema::create('ai_tools', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->string('name', 120);
            $table->string('summary', 500);
            $table->text('description')->nullable();
            $table->string('website_url', 2048);
            $table->string('documentation_url', 2048)->nullable();
            $table->string('difficulty', 24)->default('beginner');
            $table->string('status', 24)->default('pending');
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->timestamps();
            $table->index(['status', 'created_at']);
            $table->index(['created_by', 'status']);
        });

        Schema::create('ai_category_ai_tool', function (Blueprint $table): void {
            $table->foreignId('ai_tool_id')->constrained('ai_tools')->cascadeOnDelete();
            $table->foreignId('ai_category_id')->constrained('ai_categories')->cascadeOnDelete();
            $table->primary(['ai_tool_id', 'ai_category_id']);
        });

        Schema::create('ai_audience_role_ai_tool', function (Blueprint $table): void {
            $table->foreignId('ai_tool_id')->constrained('ai_tools')->cascadeOnDelete();
            $table->foreignId('ai_audience_role_id')->constrained('ai_audience_roles')->cascadeOnDelete();
            $table->primary(['ai_tool_id', 'ai_audience_role_id']);
        });

        Schema::create('audit_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedBigInteger('ai_tool_id')->nullable()->index();
            $table->string('action', 80)->index();
            $table->json('metadata')->nullable();
            $table->ipAddress('ip_address')->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('ai_audience_role_ai_tool');
        Schema::dropIfExists('ai_category_ai_tool');
        Schema::dropIfExists('ai_tools');
        Schema::dropIfExists('ai_audience_roles');
        Schema::dropIfExists('ai_categories');
    }
};
