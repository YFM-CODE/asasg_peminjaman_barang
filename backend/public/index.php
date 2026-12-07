<?php

declare(strict_types=1);

use App\Providers\AppServiceProvider;
use Core\Api;
use Core\DatabaseException;
use Core\Request;
use Core\Response;
use Core\Router;
use Core\SecurityHeaders;
use Core\ValidationException;

$baseDir = dirname(__DIR__);

// PSR-4 style autoloader untuk Core\ dan App\
spl_autoload_register(static function (string $class) use ($baseDir): void {
    $prefixes = [
        'Core\\' => $baseDir . '/core/',
        'App\\' => $baseDir . '/app/',
    ];

    foreach ($prefixes as $prefix => $dir) {
        if (str_starts_with($class, $prefix)) {
            $relative = substr($class, strlen($prefix));
            $file = $dir . str_replace('\\', '/', $relative) . '.php';
            if (is_file($file)) {
                require_once $file;
                return;
            }
        }
    }
});

$config = require $baseDir . '/config/app.php';
date_default_timezone_set((string) ($config['app']['timezone'] ?? 'Asia/Jakarta'));

SecurityHeaders::apply($config);

if (strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')) === 'OPTIONS') {
    http_response_code(Response::HTTP_NO_CONTENT);
    exit;
}

AppServiceProvider::register($config);

try {
    $router = new Router();
    $registerRoutes = require $baseDir . '/routes/api.php';
    $registerRoutes($router);

    $request = Request::capture();
    $router->dispatch($request);
} catch (ValidationException $e) {
    Api::error($e->getMessage(), Response::HTTP_UNPROCESSABLE_ENTITY, $e->errors);
} catch (DatabaseException $e) {
    $message = !empty($config['app']['debug'])
        ? 'Kesalahan database: ' . $e->getMessage()
        : 'Terjadi kesalahan pada layanan database.';
    Api::error($message, Response::HTTP_INTERNAL_SERVER_ERROR);
} catch (\RuntimeException $e) {
    $code = $e->getCode();
    $status = ($code >= 400 && $code < 600) ? $code : Response::HTTP_BAD_REQUEST;
    Api::error($e->getMessage(), $status);
} catch (\Throwable $e) {
    $message = !empty($config['app']['debug'])
        ? 'Server error: ' . $e->getMessage()
        : 'Terjadi kesalahan internal server.';
    Api::error($message, Response::HTTP_INTERNAL_SERVER_ERROR);
}
