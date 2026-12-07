<?php

declare(strict_types=1);

namespace Core;

use ReflectionClass;
use ReflectionNamedType;
use RuntimeException;

final class Container
{
    /** @var array<string, callable|string> */
    private static array $bindings = [];

    /** @var array<string, object> */
    private static array $instances = [];

    /** @var array<string, bool> */
    private static array $singletons = [];

    public static function bind(string $abstract, callable|string $concrete): void
    {
        self::$bindings[$abstract] = $concrete;
    }

    public static function singleton(string $abstract, callable|string|object $concrete): void
    {
        if (is_object($concrete) && !$concrete instanceof \Closure) {
            self::$instances[$abstract] = $concrete;
            self::$singletons[$abstract] = true;
            return;
        }

        self::$bindings[$abstract] = $concrete;
        self::$singletons[$abstract] = true;
    }

    public static function instance(string $abstract, object $instance): void
    {
        self::$instances[$abstract] = $instance;
        self::$singletons[$abstract] = true;
    }

    public static function flush(): void
    {
        self::$bindings = [];
        self::$instances = [];
        self::$singletons = [];
    }

    /**
     * Auto-wire dan resolve dependensi via Reflection.
     */
    public static function make(string $abstract): object
    {
        if (isset(self::$instances[$abstract])) {
            return self::$instances[$abstract];
        }

        $concrete = self::$bindings[$abstract] ?? $abstract;

        if ($concrete instanceof \Closure || is_callable($concrete)) {
            $object = $concrete();
        } else {
            $object = self::build($concrete);
        }

        if (!empty(self::$singletons[$abstract])) {
            self::$instances[$abstract] = $object;
        }

        return $object;
    }

    private static function build(string $className): object
    {
        if (!class_exists($className)) {
            throw new RuntimeException("Class {$className} tidak ditemukan oleh Container.");
        }

        $reflector = new ReflectionClass($className);
        if (!$reflector->isInstantiable()) {
            throw new RuntimeException("Class {$className} tidak dapat diinstansiasi (interface/abstract belum di-bind).");
        }

        $constructor = $reflector->getConstructor();
        if ($constructor === null) {
            return new $className();
        }

        $dependencies = [];
        foreach ($constructor->getParameters() as $parameter) {
            $type = $parameter->getType();

            if ($type instanceof ReflectionNamedType && !$type->isBuiltin()) {
                $dependencies[] = self::make($type->getName());
                continue;
            }

            if ($parameter->isDefaultValueAvailable()) {
                $dependencies[] = $parameter->getDefaultValue();
                continue;
            }

            throw new RuntimeException(
                "Tidak dapat melakukan auto-wiring parameter \${$parameter->getName()} pada {$className}."
            );
        }

        return $reflector->newInstanceArgs($dependencies);
    }
}
