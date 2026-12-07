<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Core\Api;
use Core\Auth;
use Core\Request;
use Core\Response;

final class RoleMiddleware
{
    public function __construct(private readonly Auth $auth)
    {
    }

    public function handle(Request $request, callable $next, ?string $allowedRoles = null): void
    {
        $role = $this->auth->role();
        $allowed = $allowedRoles !== null
            ? array_filter(array_map('trim', explode(',', $allowedRoles)))
            : [];

        if ($role === null || ($allowed !== [] && !in_array($role, $allowed, true))) {
            Api::error('Anda tidak memiliki izin untuk mengakses fitur ini.', Response::HTTP_FORBIDDEN);
        }

        $next($request);
    }
}
