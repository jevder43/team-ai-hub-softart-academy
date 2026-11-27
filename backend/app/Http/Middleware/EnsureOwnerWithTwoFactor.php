<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class EnsureOwnerWithTwoFactor
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user()?->isOwner()) {
            abort(403, 'Само Owner може да използва административния панел.');
        }

        if (! $request->user()->hasTwoFactor()) {
            abort(403, 'Активирай двуфакторна защита от профила си, за да използваш админ панела.');
        }

        return $next($request);
    }
}
