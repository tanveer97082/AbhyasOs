<?php
declare(strict_types=1);

/**
 * Zero-dependency PSR-4 autoloader for the App\ namespace.
 * Works directly on Ubuntu + PHP-FPM even without running `composer install`.
 */
spl_autoload_register(static function (string $class): void {
    $prefix = 'App\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }

    $relative = substr($class, strlen($prefix));
    $path = __DIR__ . '/src/' . str_replace('\\', '/', $relative) . '.php';

    if (is_file($path)) {
        require_once $path;
    }
});
