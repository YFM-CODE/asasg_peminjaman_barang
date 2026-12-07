<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Core\Api;
use Core\RateLimiter;
use Core\Request;
use Core\Response;

final class ThrottleMiddleware
{
    public function __construct(
        private readonly RateLimiter $rateLimiter,
        private readonly int $maxAttempts = 120,
        private readonly int $decaySeconds = 60
    ) {
    }

    public function handle(Request $request, callable $next, ?string $param = null): void
    {
        $max = $param !== null && is_numeric($param) ? (int) $param : $this->maxAttempts;
        $key = 'api:' . $request->ip();

        if ($this->rateLimiter->tooManyAttempts($key, $max, $this->decaySeconds)) {
            $retryAfter = $this->rateLimiter->availableIn($key, $this->decaySeconds);
            header("Retry-After: {$retryAfter}");
            Api::error(
                "Terlalu banyak permintaan. Silakan coba lagi dalam {$retryAfter} detik.",
                Response::HTTP_TOO_MANY_REQUESTS
            );
        }

        $this->rateLimiter->hit($key, $this->decaySeconds);
        $next($request);
    }
}
