<?php
namespace Core;

use App\Enums\UserRole;
use App\Http\Middleware\AuthMiddleware;
use App\Http\Middleware\RoleMiddleware;
use ReflectionMethod;
use ReflectionNamedType;

final class Router
{
    /** @var array<int, array{method: string, pattern: string, handler: array{0: string, 1: string}|callable, middleware: array<int, string>}> */
    private array $routes = [];

    /** @var array<int, string> */
    private array $groupMiddleware = [];

    private string $groupPrefix = '';

    /**
     * @param array{prefix?: string, middleware?: array<int, string>} $attributes
     */
    public function group(array $attributes, callable $callback): void
    {
        $prevPrefix = $this->groupPrefix;
        $prevMiddleware = $this->groupMiddleware;

        $prefix = trim((string) ($attributes['prefix'] ?? ''), '/');
        if ($prefix !== '') {
            $this->groupPrefix = rtrim($prevPrefix, '/') . '/' . $prefix;
        }

        if (!empty($attributes['middleware'])) {
            $this->groupMiddleware = array_merge($prevMiddleware, $attributes['middleware']);
        }

        $callback($this);

        $this->groupPrefix = $prevPrefix;
        $this->groupMiddleware = $prevMiddleware;
    }

    /**
     * @param array{0: string, 1: string}|callable $handler
     * @param array<int, string|UserRole> $middleware
     */
    public function get(string $uri, array|callable $handler, array $middleware = []): void
    {
        $this->addRoute('GET', $uri, $handler, $middleware);
    }

    /**
     * @param array{0: string, 1: string}|callable $handler
     * @param array<int, string|UserRole> $middleware
     */
    public function post(string $uri, array|callable $handler, array $middleware = []): void
    {
        $this->addRoute('POST', $uri, $handler, $middleware);
    }

    /**
     * @param array{0: string, 1: string}|callable $handler
     * @param array<int, string|UserRole> $middleware
     */
    public function put(string $uri, array|callable $handler, array $middleware = []): void
    {
        $this->addRoute('PUT', $uri, $handler, $middleware);
    }

    /**
     * @param array{0: string, 1: string}|callable $handler
     * @param array<int, string|UserRole> $middleware
     */
    public function patch(string $uri, array|callable $handler, array $middleware = []): void
    {
        $this->addRoute('PATCH', $uri, $handler, $middleware);
    }

    /**
     * @param array{0: string, 1: string}|callable $handler
     * @param array<int, string|UserRole> $middleware
     */
    public function delete(string $uri, array|callable $handler, array $middleware = []): void
    {
        $this->addRoute('DELETE', $uri, $handler, $middleware);
    }

    /**
     * @param array{0: string, 1: string}|callable $handler
     * @param array<int, string|UserRole> $middleware
     */
    private function addRoute(string $method, string $uri, array|callable $handler, array $middleware): void
    {
        $fullPath = rtrim($this->groupPrefix, '/') . '/' . ltrim($uri, '/');
        $normalized = '/' . trim($fullPath, '/');
        if ($normalized === '') {
            $normalized = '/';
        }

        $resolvedMiddleware = [];
        $roles = [];
        foreach ($middleware as $entry) {
            if ($entry instanceof UserRole) {
                $roles[] = $entry->value;
            } else {
                $resolvedMiddleware[] = $entry;
            }
        }

        if ($roles !== []) {
            $resolvedMiddleware[] = AuthMiddleware::class;
            $resolvedMiddleware[] = RoleMiddleware::class . ':' . implode(',', $roles);
        }

        $this->routes[] = [
            'method' => strtoupper($method),
            'pattern' => $normalized,
            'handler' => $handler,
            'middleware' => array_merge($this->groupMiddleware, $resolvedMiddleware),
        ];
    }

    public function dispatch(Request $request): void
    {
        $method = $request->method();
        $path = '/' . trim($request->path(), '/');

        foreach ($this->routes as $route) {
            if ($route['method'] !== $method) {
                continue;
            }

            $params = $this->matchPath($route['pattern'], $path);
            if ($params === null) {
                continue;
            }

            $request->setRouteParams($params);

            $runner = function (Request $req) use ($route, $params): void {
                $this->invokeHandler($route['handler'], $req, $params);
            };

            foreach (array_reverse($route['middleware']) as $mwEntry) {
                [$mwClass, $mwArg] = array_pad(explode(':', $mwEntry, 2), 2, null);
                $next = $runner;
                $runner = static function (Request $req) use ($mwClass, $mwArg, $next): void {
                    $middleware = Container::make($mwClass);
                    $middleware->handle($req, $next, $mwArg);
                };
            }

            $runner($request);
            return;
        }

        Api::error('Endpoint tidak ditemukan.', Response::HTTP_NOT_FOUND);
    }

    /** @return array<string, string>|null */
    private function matchPath(string $pattern, string $path): ?array
    {
        $regex = preg_replace_callback('/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/', static function (array $m): string {
            return '(?P<' . $m[1] . '>[^/]+)';
        }, $pattern);

        $fullRegex = '#^' . $regex . '$#';
        if (preg_match($fullRegex, $path, $matches) !== 1) {
            return null;
        }

        $params = [];
        foreach ($matches as $key => $value) {
            if (is_string($key)) {
                $params[$key] = urldecode($value);
            }
        }
        return $params;
    }

    /**
     * @param array{0: string, 1: string}|callable $handler
     * @param array<string, string> $routeParams
     */
    private function invokeHandler(array|callable $handler, Request $request, array $routeParams): void
    {
        if (is_callable($handler) && !is_array($handler)) {
            $handler($request);
            return;
        }

        [$controllerClass, $methodName] = $handler;
        $controller = Container::make($controllerClass);
        $reflection = new ReflectionMethod($controller, $methodName);

        $args = [];
        foreach ($reflection->getParameters() as $param) {
            $type = $param->getType();
            if ($type instanceof ReflectionNamedType && !$type->isBuiltin()) {
                $typeName = $type->getName();
                if ($typeName === Request::class) {
                    $args[] = $request;
                    continue;
                }
                if (is_subclass_of($typeName, FormRequest::class)) {
                    /** @var FormRequest $formRequest */
                    $formRequest = new $typeName($request);
                    $formRequest->validate();
                    $args[] = $formRequest;
                    continue;
                }
                $args[] = Container::make($typeName);
                continue;
            }

            $paramName = $param->getName();
            if (array_key_exists($paramName, $routeParams)) {
                $val = $routeParams[$paramName];
                if ($type instanceof ReflectionNamedType && $type->getName() === 'int') {
                    if (filter_var($val, FILTER_VALIDATE_INT) === false) {
                        Api::error("Parameter {$paramName} harus berupa bilangan bulat.", Response::HTTP_BAD_REQUEST);
                    }
                    $val = (int) $val;
                }
                $args[] = $val;
                continue;
            }

            if ($param->isDefaultValueAvailable()) {
                $args[] = $param->getDefaultValue();
            }
        }

        $reflection->invokeArgs($controller, $args);
    }
}
