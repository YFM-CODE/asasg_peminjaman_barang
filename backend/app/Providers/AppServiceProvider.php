<?php

declare(strict_types=1);

namespace App\Providers;

use App\Contracts\BarangInterface;
use App\Contracts\BarangUnitInterface;
use App\Contracts\KategoriInterface;
use App\Contracts\LogAktivitasInterface;
use App\Contracts\PeminjamanInterface;
use App\Contracts\PengembalianInterface;
use App\Contracts\UserInterface;
use App\Handlers\AuthHandler;
use App\Http\Middleware\ThrottleMiddleware;
use App\Repositories\BarangRepository;
use App\Repositories\BarangUnitRepository;
use App\Repositories\KategoriRepository;
use App\Repositories\LogAktivitasRepository;
use App\Repositories\PeminjamanRepository;
use App\Repositories\PengembalianRepository;
use App\Repositories\UserRepository;
use Core\Auth;
use Core\Container;
use Core\Database;
use Core\RateLimiter;
use Core\Session;

final class AppServiceProvider
{
    /** @param array<string, mixed> $config */
    public static function register(array $config): void
    {
        // Core singletons
        Container::singleton(Database::class, static fn (): Database => new Database($config['db']));
        Container::singleton(Session::class, static fn (): Session => new Session($config['session']));
        Container::singleton(RateLimiter::class, static fn (): RateLimiter => new RateLimiter(
            (string) ($config['rate_limit']['storage_path'] ?? dirname(__DIR__, 2) . '/storage/rate_limits')
        ));
        Container::singleton(Auth::class, static fn (): Auth => new Auth(Container::make(Session::class)));

        // Centralized Interface -> Repository bindings
        Container::bind(UserInterface::class, UserRepository::class);
        Container::bind(KategoriInterface::class, KategoriRepository::class);
        Container::bind(BarangInterface::class, BarangRepository::class);
        Container::bind(BarangUnitInterface::class, BarangUnitRepository::class);
        Container::bind(PeminjamanInterface::class, PeminjamanRepository::class);
        Container::bind(PengembalianInterface::class, PengembalianRepository::class);
        Container::bind(LogAktivitasInterface::class, LogAktivitasRepository::class);

        // Rate-limited services configured via config/app.php
        Container::bind(ThrottleMiddleware::class, static fn (): ThrottleMiddleware => new ThrottleMiddleware(
            Container::make(RateLimiter::class),
            (int) ($config['rate_limit']['api_max_attempts'] ?? 120),
            (int) ($config['rate_limit']['api_decay_seconds'] ?? 60)
        ));

        Container::bind(AuthHandler::class, static fn (): AuthHandler => new AuthHandler(
            Container::make(UserInterface::class),
            Container::make(LogAktivitasInterface::class),
            Container::make(Auth::class),
            Container::make(RateLimiter::class),
            (int) ($config['rate_limit']['login_max_attempts'] ?? 5),
            (int) ($config['rate_limit']['login_decay_seconds'] ?? 60)
        ));
    }
}
