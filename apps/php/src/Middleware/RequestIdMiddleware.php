<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Support\Http;
use App\Support\RequestLogger;

/**
 * Phase 10.2 — Request ID propagation middleware.
 *
 * Every `/api` request gets/propagates an `X-Request-Id`:
 *  - If the inbound `X-Request-Id` header is present, reuse it.
 *  - Otherwise generate a fresh UUID v4 via `Http::uuidV4()`.
 *
 * The request ID is registered in `RequestLogger` so every structured log
 * entry, slow-query entry, and `AuditLogger::record()` call (via the optional
 * `$requestId` param) shares the same ID across the request lifecycle.
 *
 * The ID is also echoed back on every JSON response via the `X-Request-Id`
 * response header so clients (Android CrashLog included) can correlate.
 */
final class RequestIdMiddleware
{
    public const HEADER = 'X-Request-Id';

    /**
     * Resolve/register the request ID for the current request.
     * Returns the resolved request ID string.
     */
    public static function resolve(): string
    {
        $incoming = Http::header(self::HEADER);
        $requestId = $incoming !== '' ? $incoming : Http::uuidV4();
        RequestLogger::setRequestId($requestId);
        return $requestId;
    }

    /**
     * Echo the request ID back to the client as a response header.
     * Call just before sending the response.
     */
    public static function respond(string $requestId): void
    {
        if ($requestId !== '') {
            header(self::HEADER . ': ' . $requestId);
        }
    }
}
