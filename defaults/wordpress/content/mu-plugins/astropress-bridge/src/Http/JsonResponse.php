<?php

declare(strict_types=1);

namespace AstroPress\Bridge\Http;

/** Terminates the request with a JSON payload. */
final class JsonResponse
{
    public static function send(mixed $payload): never
    {
        header('Content-Type: application/json; charset=utf-8');
        echo wp_json_encode($payload);
        exit;
    }

    public static function error(int $status, string $code, string $message): never
    {
        status_header($status);
        self::send([
            'ok' => false,
            'code' => $code,
            'message' => $message,
        ]);
    }
}
