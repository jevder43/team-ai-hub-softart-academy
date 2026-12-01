<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\AiTool;
use App\Models\User;

final class AiToolPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, AiTool $tool): bool
    {
        return $tool->status === 'approved' || ($user->isOwner() && $user->hasTwoFactor()) || $tool->created_by === $user->id;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, AiTool $tool): bool
    {
        return ($user->isOwner() && $user->hasTwoFactor()) || ($tool->created_by === $user->id && in_array($tool->status, ['pending', 'rejected'], true));
    }

    public function delete(User $user, AiTool $tool): bool
    {
        return ($user->isOwner() && $user->hasTwoFactor()) || ($tool->created_by === $user->id && in_array($tool->status, ['pending', 'rejected'], true));
    }
}
